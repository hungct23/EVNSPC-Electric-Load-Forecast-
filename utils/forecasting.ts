import { LoadDataPoint, ForecastPoint, ForecastConfig } from '../types';
import { checkHoliday } from './dataProcessing';

// --- MACHINE LEARNING CORE ---

// Normalize data to [0, 1] range for Gradient Descent stability
const normalize = (val: number, min: number, max: number) => {
    if (max === min) return 0;
    return (val - min) / (max - min);
};

const denormalize = (val: number, min: number, max: number) => {
    return val * (max - min) + min;
};

// Feature Engineering for a single point
const extractFeatures = (
    targetTime: number, 
    temp: number, 
    humidity: number,
    dayOfWeek: number,
    isHoliday: boolean,
    gIndex: number,
    historyMap: Map<number, number>
): number[] | null => {
    
    const oneDayMs = 24 * 60 * 60 * 1000;
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
    const twoWeekMs = 14 * 24 * 60 * 60 * 1000;

    // Feature 1: Lag 24h (Same time yesterday)
    const lagDay = historyMap.get(targetTime - oneDayMs);

    // Feature 2: Lag 1 Week (Same time last week)
    const lagWeek1 = historyMap.get(targetTime - oneWeekMs);
    
    // Feature 3: Lag 2 Weeks (Same time 2 weeks ago)
    const lagWeek2 = historyMap.get(targetTime - twoWeekMs);

    // Robustness: If Lag-Week is missing, we cannot reliably predict.
    if (lagWeek1 === undefined) return null;

    const valLagDay = lagDay !== undefined ? lagDay : lagWeek1;
    const valLagWeek2 = lagWeek2 !== undefined ? lagWeek2 : lagWeek1;

    // Cyclical Time Features (0-47 to Sin/Cos)
    const timeAngle = (gIndex / 48) * 2 * Math.PI;
    const dayAngle = (dayOfWeek / 7) * 2 * Math.PI;
    
    const dateObj = new Date(targetTime);
    const month = dateObj.getMonth();
    const monthAngle = (month / 12) * 2 * Math.PI;

    // Additional Features: Peak/Off-Peak hours
    const hour = Math.floor((gIndex - 1) / 2);
    const isPeak = (hour >= 9 && hour <= 11) || (hour >= 17 && hour <= 20);
    const isOffPeak = (hour >= 0 && hour <= 4);

    // Additional Feature: Is it a weekend?
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    return [
        1, // Bias term (x0) - ALWAYS 1
        valLagDay,
        lagWeek1,
        valLagWeek2,
        temp,
        temp * temp, // Non-linear temperature effect
        humidity || 70,
        Math.sin(timeAngle),
        Math.cos(timeAngle),
        Math.sin(dayAngle),
        Math.cos(dayAngle),
        Math.sin(monthAngle),
        Math.cos(monthAngle),
        isHoliday ? 1 : 0,
        isWeekend ? 1 : 0,
        isPeak ? 1 : 0,
        isOffPeak ? 1 : 0
    ];
};

// Gradient Descent Implementation
const trainLinearModel = (
    X: number[][], 
    y: number[], 
    config: ForecastConfig
) => {
    const m = y.length;
    const n = X[0].length; // Number of features
    
    // Initialize weights small random
    let weights = new Array(n).fill(0).map(() => Math.random() * 0.01);
    
    // Feature Scaling (Min-Max)
    const colMin = new Array(n).fill(Infinity);
    const colMax = new Array(n).fill(-Infinity);
    
    // Find min/max for each column
    for(let j=0; j<n; j++) {
        if (j === 0) continue; 
        for(let i=0; i<m; i++) {
            if(X[i][j] < colMin[j]) colMin[j] = X[i][j];
            if(X[i][j] > colMax[j]) colMax[j] = X[i][j];
        }
    }

    // Normalize X matrix
    const X_norm = X.map(row => row.map((val, j) => {
        if (j === 0) return 1; 
        return normalize(val, colMin[j], colMax[j]);
    }));

    // Target Scaling
    let yMin = Infinity, yMax = -Infinity;
    for(let val of y) {
        if(val < yMin) yMin = val;
        if(val > yMax) yMax = val;
    }
    const y_norm = y.map(val => normalize(val, yMin, yMax));

    // Gradient Descent Loop
    const alpha = config.learningRate;
    const epochs = config.epochs;

    for (let iter = 0; iter < epochs; iter++) {
        const predictions = X_norm.map(row => {
            return row.reduce((sum, x, j) => sum + x * weights[j], 0);
        });

        const errors = predictions.map((pred, i) => pred - y_norm[i]);

        // Update weights
        for (let j = 0; j < n; j++) {
            let gradient = 0;
            for (let i = 0; i < m; i++) {
                gradient += errors[i] * X_norm[i][j];
            }
            weights[j] = weights[j] - (alpha / m) * gradient;
        }
    }

    return { weights, colMin, colMax, yMin, yMax };
};


export const generateForecast = (
  history: LoadDataPoint[],
  startDate: Date,
  endDate: Date,
  config: ForecastConfig = { learningRate: 0.05, epochs: 2000, historyWeeks: 52, adaptive: true },
  fullDataForAdaptation?: LoadDataPoint[] // NEW: Optional full data for Online Learning during backtest
): ForecastPoint[] => {
  if (history.length < 48 * 7) return []; 

  // 1. Detect Structural Break (Scaling Factor)
  // We compare the average load before and after 01/07/2025 to detect the scale of the 2 removed provinces
  const breakDate = new Date(2025, 6, 1); // 01/07/2025
  const breakTimestamp = breakDate.getTime();

  const dataBefore = history.filter(d => d.timestamp < breakTimestamp);
  const dataAfter = history.filter(d => d.timestamp >= breakTimestamp);

  let scalingFactor = 1.0;
  if (dataBefore.length > 0 && dataAfter.length > 0) {
    const avgBefore = dataBefore.reduce((sum, d) => sum + d.value, 0) / dataBefore.length;
    const avgAfter = dataAfter.reduce((sum, d) => sum + d.value, 0) / dataAfter.length;
    
    if (avgAfter < avgBefore * 0.95) {
      scalingFactor = avgAfter / avgBefore;
      console.log(`Structural break detected on 01/07/2025. Auto-scaling factor for old data: ${scalingFactor.toFixed(4)}`);
    }
  }

  // 2. Prepare Training Data
  const historyMap = new Map<number, number>();
  history.forEach(d => {
    const value = d.timestamp < breakTimestamp ? d.value * scalingFactor : d.value;
    historyMap.set(d.timestamp, value);
  });

  const trainX: number[][] = [];
  const trainY: number[] = [];

  // Use more history for "Expert" level (up to 1 year if available)
  const cutoffTime = history[history.length - 1].timestamp - (config.historyWeeks * 7 * 24 * 3600 * 1000);
  
  // SMARTER SELECTION: Ensure we include ALL past holidays if available, even outside the window
  // This helps the model learn the "Holiday Effect" even with small windows
  const specialDaysData = history.filter(d => d.timestamp < cutoffTime && (d.isHoliday || d.dayOfWeek === 0));
  const windowData = history.filter(d => d.timestamp >= cutoffTime);
  
  const trainingData = [...specialDaysData, ...windowData];

  trainingData.forEach(d => {
      const features = extractFeatures(d.timestamp, d.temp, d.humidity || 70, d.dayOfWeek, d.isHoliday || false, d.gIndex, historyMap);
      if (features) {
          trainX.push(features);
          const targetValue = d.timestamp < breakTimestamp ? d.value * scalingFactor : d.value;
          trainY.push(targetValue);
      }
  });

  if (trainX.length < 50) return []; 

  // 3. Train Initial Model
  const model = trainLinearModel(trainX, trainY, config);
  
  // Clone weights for adaptive updates
  let currentWeights = [...model.weights];

  // 4. Generate Forecast (Recursive + Adaptive)
  const resultPoints: ForecastPoint[] = [];
  let currentDay = new Date(startDate);
  currentDay.setHours(0, 0, 0, 0);

  const finalTimestamp = new Date(endDate);
  finalTimestamp.setHours(23, 59, 59, 999);

  const dynamicHistoryMap = new Map<number, number>(historyMap);

  while (currentDay.getTime() <= finalTimestamp.getTime()) {
      for (let i = 1; i <= 48; i++) {
        const hours = Math.floor((i - 1) / 2);
        const mins = (i - 1) % 2 === 0 ? 0 : 30;
        
        const pointTime = new Date(currentDay);
        pointTime.setHours(hours, mins, 0, 0);
        const timestamp = pointTime.getTime();

        if (timestamp > finalTimestamp.getTime()) break;

        const timeLabel = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
        const dateStr = `${String(pointTime.getDate()).padStart(2, '0')}/${String(pointTime.getMonth() + 1).padStart(2, '0')}`;
        const dayOfWeek = pointTime.getDay();

        // Weather
        let temp = 30;
        let humidity = 70;
        
        const knownPoint = history.find(h => h.timestamp === timestamp);
        if (knownPoint) {
            temp = knownPoint.temp;
            humidity = knownPoint.humidity || 70;
        } else if (fullDataForAdaptation) {
            const actualPoint = fullDataForAdaptation.find(d => d.timestamp === timestamp);
            if (actualPoint) {
                temp = actualPoint.temp;
                humidity = actualPoint.humidity || 70;
            } else {
                 const hourOffset = (hours - 14) * (Math.PI / 12);
                 temp = 29 + Math.cos(hourOffset) * 5;
            }
        } else {
             const hourOffset = (hours - 14) * (Math.PI / 12);
             temp = 29 + Math.cos(hourOffset) * 5;
        }

        const isHoliday = checkHoliday(pointTime);

        const features = extractFeatures(timestamp, temp, humidity, dayOfWeek, isHoliday, i, dynamicHistoryMap);
        
        let predictedVal = 0;
        let baselineVal = 0;

        if (features) {
            const features_norm = features.map((val, j) => {
                if (j === 0) return 1; 
                return normalize(val, model.colMin[j], model.colMax[j]);
            });

            const normPred = features_norm.reduce((sum, x, j) => sum + x * currentWeights[j], 0);
            const regressionVal = denormalize(normPred, model.yMin, model.yMax);
            
            baselineVal = features[2]; // Lag 1 Week (Same time last week)

            // --- ENSEMBLE LOGIC ---
            // We combine the ML Regression (good for weather/trends) 
            // with the Baseline Persistence (good for exact daily shape)
            
            // IF HOLIDAY: 
            // 1. The baseline (T-7) might be a normal day, so we should decrease its weight.
            // 2. We apply a heuristic "Holiday Fatigue" if the model didn't learn it well.
            if (isHoliday) {
                // For holidays, we rely 100% on regression because regression should have learned the "isHoliday" negative weight
                predictedVal = regressionVal;
                
                // Safety Check: If regressionVal is higher than 90% of last week's normal day, 
                // it probably didn't learn the holiday effect. Force a 15% discount.
                if (predictedVal > baselineVal * 0.9) {
                    predictedVal = baselineVal * 0.82; // Typical deep drop for major holidays
                }
            } else {
                // Weight: 70% Regression, 30% Baseline for stability
                predictedVal = (regressionVal * 0.7) + (baselineVal * 0.3);
            }
            
            // --- ONLINE LEARNING / ADAPTATION STEP ---
            if (config.adaptive && fullDataForAdaptation) {
                const actualPoint = fullDataForAdaptation.find(d => d.timestamp === timestamp);
                if (actualPoint) {
                    const actualVal = actualPoint.value;
                    const actualValNorm = normalize(actualVal, model.yMin, model.yMax);
                    const error = normPred - actualValNorm;
                    const adaptiveLR = 0.01; // Slower adaptation for stability with many features
                    
                    for(let w=0; w<currentWeights.length; w++) {
                        currentWeights[w] = currentWeights[w] - adaptiveLR * error * features_norm[w];
                    }
                }
            }
        } else {
             predictedVal = 0;
        }

        predictedVal = Math.max(0, predictedVal);
        dynamicHistoryMap.set(timestamp, predictedVal);

        resultPoints.push({
            timestamp: pointTime,
            dateStr,
            timeLabel,
            ensemble: parseFloat(predictedVal.toFixed(2)),
            baseline: parseFloat(baselineVal.toFixed(2)),
            regression: parseFloat(predictedVal.toFixed(2)),
            trend: 0, 
            dayOfWeek: dayOfWeek
        });
      }
      currentDay.setDate(currentDay.getDate() + 1);
  }

  return resultPoints;
};

export const calculateMetrics = (actuals: LoadDataPoint[], predicted: ForecastPoint[]) => {
  const validPreds = predicted.filter(p => actuals.some(a => Math.abs(a.timestamp - p.timestamp.getTime()) < 1000));
  
  if (validPreds.length === 0) return { mape: 0, rmse: 0, confidence: 'Không xác định', confidenceColor: 'gray' };

  let sumApe = 0;
  let sumSqError = 0;
  let count = 0;

  validPreds.forEach(p => {
    const act = actuals.find(a => Math.abs(a.timestamp - p.timestamp.getTime()) < 1000);
    if (act && act.value > 0) {
      const diff = act.value - p.ensemble;
      sumApe += Math.abs(diff / act.value);
      sumSqError += diff * diff;
      count++;
    }
  });

  const mape = (sumApe / count) * 100;
  const rmse = Math.sqrt(sumSqError / count);

  let confidence = 'Thấp';
  let confidenceColor = 'red';

  if (mape < 3) {
      confidence = 'Rất Cao';
      confidenceColor = 'green';
  } else if (mape < 5) {
      confidence = 'Cao';
      confidenceColor = 'green';
  } else if (mape < 10) {
      confidence = 'Trung bình';
      confidenceColor = 'orange';
  }

  return {
    mape,
    rmse,
    confidence,
    confidenceColor
  };
};