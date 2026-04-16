import { LoadDataPoint, ForecastPoint, ForecastConfig } from '../types';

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

    return [
        1, // Bias term (x0) - ALWAYS 1
        valLagDay,
        lagWeek1,
        valLagWeek2,
        temp,
        humidity || 70,
        Math.sin(timeAngle),
        Math.cos(timeAngle),
        Math.sin(dayAngle),
        Math.cos(dayAngle)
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
  config: ForecastConfig = { learningRate: 0.1, epochs: 1000, historyWeeks: 8, adaptive: false },
  fullDataForAdaptation?: LoadDataPoint[] // NEW: Optional full data for Online Learning during backtest
): ForecastPoint[] => {
  if (history.length < 48 * 7) return []; 

  // 1. Prepare Training Data
  const historyMap = new Map<number, number>();
  history.forEach(d => historyMap.set(d.timestamp, d.value));

  const trainX: number[][] = [];
  const trainY: number[] = [];

  const cutoffTime = history[history.length - 1].timestamp - (config.historyWeeks * 7 * 24 * 3600 * 1000);
  const trainingData = history.filter(d => d.timestamp >= cutoffTime);

  trainingData.forEach(d => {
      const features = extractFeatures(d.timestamp, d.temp, d.humidity || 70, d.dayOfWeek, d.gIndex, historyMap);
      if (features) {
          trainX.push(features);
          trainY.push(d.value);
      }
  });

  if (trainX.length < 50) return []; 

  // 2. Train Initial Model
  const model = trainLinearModel(trainX, trainY, config);
  
  // Clone weights for adaptive updates so we don't mess up the base model if needed later
  let currentWeights = [...model.weights];

  // 3. Generate Forecast (Recursive + Adaptive)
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
            // If in backtest mode, grab actual weather to simulate 'perfect' weather forecast or realtime reading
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

        const features = extractFeatures(timestamp, temp, humidity, dayOfWeek, i, dynamicHistoryMap);
        
        let predictedVal = 0;
        let baselineVal = 0;

        if (features) {
            // Apply Model using currentWeights
            const features_norm = features.map((val, j) => {
                if (j === 0) return 1; 
                return normalize(val, model.colMin[j], model.colMax[j]);
            });

            const normPred = features_norm.reduce((sum, x, j) => sum + x * currentWeights[j], 0);
            predictedVal = denormalize(normPred, model.yMin, model.yMax);
            
            baselineVal = features[2]; // Lag 1 Week

            // --- ONLINE LEARNING / ADAPTATION STEP ---
            if (config.adaptive && fullDataForAdaptation) {
                const actualPoint = fullDataForAdaptation.find(d => d.timestamp === timestamp);
                if (actualPoint) {
                    const actualVal = actualPoint.value;
                    const actualValNorm = normalize(actualVal, model.yMin, model.yMax);
                    
                    // Calculate Error (Prediction - Target)
                    const error = normPred - actualValNorm;
                    
                    // Update Weights (Stochastic Gradient Descent Step)
                    // We use a smaller learning rate for adaptation to avoid wild oscillations
                    const adaptiveLR = 0.02; 
                    
                    for(let w=0; w<currentWeights.length; w++) {
                        // w_new = w_old - alpha * error * feature_value
                        currentWeights[w] = currentWeights[w] - adaptiveLR * error * features_norm[w];
                    }
                }
            }
            // -----------------------------------------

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