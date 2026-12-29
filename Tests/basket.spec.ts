
import { test, expect } from '@playwright/test';
import Ajv from 'ajv';

test('API-TC-011: Retrieve basket with valid authentication', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_basket_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register a new customer
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Log in
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  // Extract token and basket ID
  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  expect(token).toBeTruthy();
  expect(basketId).toBeDefined();

  // Retrieve basket
  const basketResponse = await request.get(
    `${baseURL}/rest/basket/${basketId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  // Validate HTTP response
  expect(basketResponse.status()).toBe(200);

  expect(basketResponse.headers()['content-type'])
    .toContain('application/json');

  const body = await basketResponse.json();

  // Validate JSON Schema
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: { type: 'string' },
      data: {
        type: 'object',
        required: ['id', 'UserId'],
        properties: {
          id: { type: 'integer' },
          UserId: { type: 'integer' }
        }
      }
    }
  };

  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify correct basket
  expect(body.data.id).toBe(basketId);

});

test('API-TC-012: Add product to basket', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_add_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register test user
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Login
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  // Add product to basket
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(basketId),
        quantity: 1
      }
    }
  );

  // Verify status
  expect(addResponse.status()).toBe(200);

  // Verify Content-Type
  expect(addResponse.headers()['content-type'])
    .toContain('application/json');

  const body = await addResponse.json();

  // Define response schema
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: { type: 'string' },
      data: {
        type: 'object',
        required: ['id', 'ProductId', 'BasketId', 'quantity'],
        properties: {
          id: { type: 'integer' },
          ProductId: { type: 'integer' },
          BasketId: {
            anyOf: [
              { type: 'integer' },
              { type: 'string' }
            ]
          },
          quantity: { type: 'integer' }
        }
      }
    }
  };

  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify added product
  expect(body.data.ProductId).toBe(51);
  expect(body.data.quantity).toBe(1);
  expect(String(body.data.BasketId)).toBe(String(basketId));

});

test('API-TC-013: Reject basket quantity zero', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_zero_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register a new test account
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Log in
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  // Attempt to add a product with quantity zero
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(basketId),
        quantity: 0
      }
    }
  );

  // Retrieve basket to check whether zero quantity was saved
const basketResponse = await request.get(
  `${baseURL}/rest/basket/${basketId}`,
  {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }
);

console.log(
  'Basket retrieval status:',
  basketResponse.status()
);

if (basketResponse.ok()) {
  const basketBody = await basketResponse.json();

  console.log(
    'Basket contents:',
    JSON.stringify(basketBody.data, null, 2)
  );
}

  console.log(
  'API-TC-013 HTTP Status:',
  addResponse.status()
);

console.log(
  'API-TC-013 Content-Type:',
  addResponse.headers()['content-type']
);

console.log(
  'API-TC-013 Response Body:',
  await addResponse.text()
);

  // Verify invalid quantity is rejected
  expect([400, 422]).toContain(addResponse.status());

  // Read response content type
  const contentType = addResponse.headers()['content-type'] || '';

  // Handle JSON error response
  if (contentType.includes('application/json')) {
    const body = await addResponse.json();

    const schema = {
      type: 'object',
      properties: {
        status: { type: 'string' },
        message: { type: 'string' },
        error: { type: 'string' }
      }
    };

    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    expect(
      validate(body),
      JSON.stringify(validate.errors)
    ).toBe(true);

  } else {
    // Some error responses may be text or HTML
    const responseText = await addResponse.text();

    expect(responseText.length).toBeGreaterThan(0);
  }

});

test('API-TC-014: Add product with quantity one', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_quantity1_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register a new test customer
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Log in
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  // Add product with quantity 1
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(basketId),
        quantity: 1
      }
    }
  );

  // Verify successful creation
  expect(addResponse.status()).toBe(200);

  // Verify Content-Type
  expect(addResponse.headers()['content-type'])
    .toContain('application/json');

  const body = await addResponse.json();

  // JSON Schema validation
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'object',
        required: ['id', 'ProductId', 'BasketId', 'quantity'],
        properties: {
          id: { type: 'integer' },
          ProductId: { type: 'integer' },
          BasketId: {
            anyOf: [
              { type: 'integer' },
              { type: 'string' }
            ]
          },
          quantity: { type: 'integer' }
        }
      }
    }
  };

  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify correct quantity and basket
  expect(body.data.quantity).toBe(1);
  expect(body.data.ProductId).toBe(51);
  expect(String(body.data.BasketId)).toBe(String(basketId));

});

test('API-TC-015: Update basket item quantity', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_update_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register a new test customer
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Log in
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  // Add a product with quantity 1
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(basketId),
        quantity: 1
      }
    }
  );

  expect(addResponse.status()).toBe(200);

  const addBody = await addResponse.json();

  const basketItemId = addBody.data.id;

  // Update quantity from 1 to 2
  const updateResponse = await request.put(
    `${baseURL}/api/BasketItems/${basketItemId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        quantity: 2
      }
    }
  );

  // Verify successful update
  expect(updateResponse.status()).toBe(200);

  expect(updateResponse.headers()['content-type'])
    .toContain('application/json');

  const body = await updateResponse.json();

  // JSON Schema validation
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'object',
        required: ['id', 'ProductId', 'BasketId', 'quantity'],
        properties: {
          id: { type: 'integer' },
          ProductId: { type: 'integer' },
          BasketId: { type: 'integer' },
          quantity: { type: 'integer' }
        }
      }
    }
  };

  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify updated quantity
  expect(body.data.quantity).toBe(2);
  expect(body.data.id).toBe(basketItemId);

});

test('API-TC-016: Remove product from basket', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  const email = `ws3_delete_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register a new test customer
  const registrationResponse = await request.post(
    `${baseURL}/api/Users/`,
    {
      data: {
        email,
        password,
        passwordRepeat: password,
        securityQuestion: { id: 1 },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Log in
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();

  const token = loginBody.authentication.token;
  const basketId = loginBody.authentication.bid;

  // Add a product to the basket
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(basketId),
        quantity: 1
      }
    }
  );

  expect(addResponse.status()).toBe(200);

  const addBody = await addResponse.json();

  const basketItemId = addBody.data.id;

  // Delete the basket item
  const deleteResponse = await request.delete(
    `${baseURL}/api/BasketItems/${basketItemId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  // Verify deletion response
  expect(deleteResponse.status()).toBe(200);

  expect(deleteResponse.headers()['content-type'])
    .toContain('application/json');

  const body = await deleteResponse.json();

  // JSON Schema validation
  const schema = {
    type: 'object',
    required: ['status', 'data'],
    properties: {
      status: {
        type: 'string',
        const: 'success'
      },
      data: {
        type: 'object'
      }
    }
  };

  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify successful deletion response
  expect(body.status).toBe('success');

});