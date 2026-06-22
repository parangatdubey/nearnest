/**
 * Structured Logger for NearNest Backend
 * Automatically correlates requestId in every log
 */
function log(level, message, data = {}, req = null) {
  const requestId = req?.requestId || data.requestId || 'system';
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    requestId,
    message,
    ...data
  };

  if (level === 'ERROR') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

const logger = {
  info: (message, data, req) => log('INFO', message, data, req),
  error: (message, error, req) => {
    const errorData = {
      errorMessage: error?.message || 'Unknown error',
      errorCode: error?.errorCode || null
    };
    if (process.env.NODE_ENV === 'development') {
      errorData.stack = error?.stack;
    }
    log('ERROR', message, errorData, req);
  },
  warn: (message, data, req) => log('WARN', message, data, req),
};

module.exports = logger;
