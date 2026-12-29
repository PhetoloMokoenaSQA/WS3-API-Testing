import { test, expect } from '@playwright/test';
import Ajv from 'ajv';

test('API-TC-001: Retrieve all products', async ({ request }) => {

  // Step 1: Send GET request
  const response = await request.get('http://localhost:3000/api/Products');

  // Step 2: Verify HTTP status code
  expect(response.status()).toBe(200);

  // Step 3: Verify response Content-Type
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Step 4: Read JSON response
  const body = await response.json();

  // Step 5: Define expected JSON Schema
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'price'],
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            price: { type: 'number' }
          }
        }
      }
    }
  };

  // Step 6: Validate JSON Schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  const isValid = validate(body);

  expect(
    isValid,
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Step 7: Verify products are returned
  expect(body.data.length).toBeGreaterThan(0);

});
test('API-TC-002: Search for an existing product', async ({ request }) => {

  // Send product search request
  const response = await request.get(
    'http://localhost:3000/rest/products/search',
    {
      params: {
        q: 'apple'
      }
    }
  );

  // Verify status code
  expect(response.status()).toBe(200);

  // Verify response header
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Read response
  const body = await response.json();

  // Define JSON Schema
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'price'],
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            price: { type: 'number' }
          }
        }
      }
    }
  };

  // Validate schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify search results
  expect(body.data.length).toBeGreaterThan(0);

});
test('API-TC-003: Search for a nonexistent product', async ({ request }) => {

  // Step 1: Search for a product that does not exist
  const response = await request.get(
    'http://localhost:3000/rest/products/search',
    {
      params: {
        q: 'nonexistentproductxyz987654'
      }
    }
  );

  // Step 2: Verify HTTP status code
  expect(response.status()).toBe(200);

  // Step 3: Verify response Content-Type
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Step 4: Read JSON response
  const body = await response.json();

  // Step 5: Define JSON Schema
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'price'],
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            price: { type: 'number' }
          }
        }
      }
    }
  };

  // Step 6: Validate JSON Schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Step 7: Verify no matching products are returned
  expect(body.data).toHaveLength(0);

});
test('API-TC-004: Retrieve product using invalid ID', async ({ request }) => {

  // Send request with a nonexistent product ID
  const response = await request.get(
    'http://localhost:3000/api/Products/999999'
  );

  // Verify the product was not found
  expect(response.status()).toBe(404);

  // Verify JSON response header
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Read the response body
  const body = await response.json();

  console.log(
  'API-TC-004 HTTP Status:',
  response.status()
);

console.log(
  'API-TC-004 Response Body:',
  JSON.stringify(body, null, 2)
);


  // Define expected error schema
  const schema = {
  type: 'object',
  required: ['message', 'errors'],
  properties: {
    message: {
      type: 'string',
      const: 'Not Found'
    },
    errors: {
      type: 'array'
    }
  }
};

expect(body.message).toBe('Not Found');
expect(body.errors).toEqual([]);

  // Validate the error response
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

});
