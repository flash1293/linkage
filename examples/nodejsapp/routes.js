const express = require('express');
const router = express.Router();
const { trace, metrics } = require('@opentelemetry/api');
const { logs } = require('@opentelemetry/api-logs');

const tracer = trace.getTracer('default');
const meter = metrics.getMeter('default');
const logger = logs.getLogger('default');

const requestCounter = meter.createCounter('http_requests_total');
const errorCounter = meter.createCounter('http_errors_total');
const dbRequestCounter = meter.createCounter('db_requests_total');

// Fake database service
class DatabaseService {
  async query(operation, table) {
    const span = tracer.startSpan(`db.${operation}`, {
      attributes: {
        'db.operation': operation,
        'db.table': table,
        'db.system': 'fake-db'
      }
    });

    try {
      // Random delay between 10-200ms for database operations
      const delay = Math.random() * 190 + 10;
      await new Promise(resolve => setTimeout(resolve, delay));

      // 5% chance of database error
      if (Math.random() < 0.05) {
        const error = new Error(`Database connection timeout for ${operation} on ${table}`);
        span.recordException(error);
        span.setStatus({ code: 2, message: error.message });
        dbRequestCounter.add(1, { operation, table, status: 'error' });
        logger.emit({
          severityText: 'ERROR',
          body: `Database error: ${error.message}`,
          attributes: { operation, table }
        });
        throw error;
      }

      dbRequestCounter.add(1, { operation, table, status: 'success' });
      span.setStatus({ code: 1 });
      return true;
    } finally {
      span.end();
    }
  }

  async getUsers() {
    await this.query('SELECT', 'users');
    return [
      { id: 1, name: 'John Doe' },
      { id: 2, name: 'Jane Doe' },
    ];
  }

  async getProducts() {
    await this.query('SELECT', 'products');
    return [
      { id: 1, name: 'Product 1' },
      { id: 2, name: 'Product 2' },
    ];
  }
}

const db = new DatabaseService();

// Helper function to add artificial delay
const addRandomDelay = async () => {
  const delay = Math.random() * 500 + 50; // 50-550ms delay
  await new Promise(resolve => setTimeout(resolve, delay));
};

// Helper function to maybe throw an error
const maybeThrowError = (errorRate = 0.1) => {
  if (Math.random() < errorRate) {
    throw new Error(`Random service error (${Math.floor(Math.random() * 1000)})`);
  }
};

router.get('/', async (req, res) => {
  const span = tracer.startSpan('hello-world');
  
  try {
    requestCounter.add(1, { route: '/' });
    span.addEvent('starting hello world');
    
    await addRandomDelay();
    maybeThrowError(0.05); // 5% error rate
    
    logger.emit({
      severityText: 'INFO',
      body: 'Hello World!',
      attributes: { route: '/' }
    });
    res.send('Hello World!');
  } catch (error) {
    errorCounter.add(1, { route: '/', error_type: 'service_error' });
    span.recordException(error);
    span.setStatus({ code: 2, message: error.message });
    logger.emit({
      severityText: 'ERROR',
      body: `Error in hello world: ${error.message}`,
      attributes: { route: '/' }
    });
    res.status(500).send('Internal Server Error');
  } finally {
    span.end();
  }
});

// sf:traces:{.http.route="/users"}
router.get('/users', async (req, res) => {
  const span = tracer.startSpan('get-users');
  
  try {
    // sf:metric:http_requests_total{route="/users"}
    requestCounter.add(1, { route: '/users' });
    span.addEvent('getting users');
    
    await addRandomDelay();
    maybeThrowError(0.08); // 8% error rate
    
    const users = await db.getUsers();
    
    logger.emit({
      severityText: 'INFO',
      body: 'Getting users',
      attributes: { route: '/users', user_count: users.length }
    });
    res.json(users);
  } catch (error) {
    errorCounter.add(1, { route: '/users', error_type: error.message.includes('Database') ? 'db_error' : 'service_error' });
    span.recordException(error);
    span.setStatus({ code: 2, message: error.message });
    logger.emit({
      severityText: 'ERROR',
      body: `Error getting users: ${error.message}`,
      attributes: { route: '/users' }
    });
    res.status(500).send('Internal Server Error');
  } finally {
    span.end();
  }
});

router.get('/products', async (req, res) => {
  const span = tracer.startSpan('get-products');
  
  try {
    requestCounter.add(1, { route: '/products' });
    span.addEvent('getting products');
    
    await addRandomDelay();
    maybeThrowError(0.12); // 12% error rate
    
    const products = await db.getProducts();
    
    logger.emit({
      severityText: 'INFO',
      body: 'Getting products',
      attributes: { route: '/products', product_count: products.length }
    });
    res.json(products);
  } catch (error) {
    errorCounter.add(1, { route: '/products', error_type: error.message.includes('Database') ? 'db_error' : 'service_error' });
    span.recordException(error);
    span.setStatus({ code: 2, message: error.message });
    logger.emit({
      severityText: 'ERROR',
      body: `Error getting products: ${error.message}`,
      attributes: { route: '/products' }
    });
    res.status(500).send('Internal Server Error');
  } finally {
    span.end();
  }
});

module.exports = router;
