
import { test, expect } from '@playwright/test';
import Ajv from 'ajv';

test('API-TC-017: Access basket without authentication', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  // Create a test customer
  const email = `ws3_noauth_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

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

  // Log in to obtain the customer's basket ID
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: { email, password }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();
  const basketId = loginBody.authentication.bid;

  // Request the basket WITHOUT an Authorization header
  const basketResponse = await request.get(
    `${baseURL}/rest/basket/${basketId}`,
    {
      headers: {
        Authorization: ''
      }
    }
  );

  // Verify access is denied
  expect([401, 403]).toContain(basketResponse.status());

  // Verify the response does not expose basket data
  const responseText = await basketResponse.text();

  expect(responseText).not.toContain('"Products"');

  // Inspect response format
  const contentType = basketResponse.headers()['content-type'] || '';

  if (contentType.includes('application/json')) {
    const body = JSON.parse(responseText);

    const schema = {
      type: 'object'
    };

    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    expect(
      validate(body),
      JSON.stringify(validate.errors)
    ).toBe(true);
  }

});

test('API-TC-018: User A cannot access User B basket', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';
  const password = 'TestPassword123!';

  // STEP 1: Create and authenticate a test user
  async function createUser(label: string) {

    const email =
      `ws3_${label}_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

    // Register user
    const registrationResponse = await request.post(
      `${baseURL}/api/Users/`,
      {
        data: {
          email,
          password,
          passwordRepeat: password,
          securityQuestion: {
            id: 1
          },
          securityAnswer: 'TestAnswer123'
        }
      }
    );

    expect(registrationResponse.status()).toBe(201);

    // Log in
    const loginResponse = await request.post(
      `${baseURL}/rest/user/login`,
      {
        data: {
          email,
          password
        }
      }
    );

    expect(loginResponse.status()).toBe(200);

    const loginBody = await loginResponse.json();

    // Capture authentication details
    const token = loginBody.authentication.token as string;
    const basketId = Number(loginBody.authentication.bid);

    expect(token.length).toBeGreaterThan(0);
    expect(Number.isInteger(basketId)).toBe(true);

    return {
      token,
      basketId
    };
  }

  // STEP 2: Create two independent users
  const userA = await createUser('A');
  const userB = await createUser('B');

  // Verify they have different baskets
  expect(userA.basketId).not.toBe(userB.basketId);

  // STEP 3: User A attempts to retrieve User B's basket
  const response = await request.get(
    `${baseURL}/rest/basket/${userB.basketId}`,
    {
      headers: {
        Authorization: `Bearer ${userA.token}`
      }
    }
  );

  // STEP 4: Capture actual response
  const responseText = await response.text();
  const contentType = response.headers()['content-type'] || '';

  console.log('API-TC-018 HTTP Status:', response.status());
  console.log('API-TC-018 Content-Type:', contentType);
  console.log('API-TC-018 Response Body:', responseText);
  console.log('User A Basket ID:', userA.basketId);
  console.log('User B Basket ID:', userB.basketId);

  // STEP 5: Validate JSON response when applicable
  if (contentType.includes('application/json')) {

    const body = JSON.parse(responseText);

    // JSON Schema for the observed response envelope.
    // This accepts either an object or null so that
    // the authorization assertion can evaluate the result.
    const schema = {
      type: 'object',
      required: ['status', 'data'],
      properties: {
        status: {
          type: 'string'
        },
        data: {
          anyOf: [
            { type: 'object' },
            { type: 'null' }
          ]
        }
      }
    };

    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    expect(
      validate(body),
      JSON.stringify(validate.errors)
    ).toBe(true);

    // If basket data is returned, inspect its ownership.
    if (body.data && typeof body.data === 'object') {

      console.log(
        'Returned Basket ID:',
        body.data.id
      );

      console.log(
        'Returned User ID:',
        body.data.UserId
      );
    }
  }

  // STEP 6: Verify User A cannot access User B's basket
  expect(
    [401, 403, 404],
    'Cross-user basket request should be denied'
  ).toContain(response.status());

  // STEP 7: Verify private basket data is not exposed
  expect(responseText).not.toContain('"Products"');

});

test('API-TC-019: User A cannot modify User B basket', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';
  const password = 'TestPassword123!';

  // STEP 1: Helper to register and authenticate users
  async function createUser(label: string) {

    const email =
      `ws3_${label}_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

    // Register user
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

    return {
      token: loginBody.authentication.token as string,
      basketId: Number(loginBody.authentication.bid)
    };
  }

  // STEP 2: Create two independent users
  const userA = await createUser('A');
  const userB = await createUser('B');

  expect(userA.basketId).not.toBe(userB.basketId);

  // STEP 3: User B adds a product to their basket
  const addResponse = await request.post(
    `${baseURL}/api/BasketItems/`,
    {
      headers: {
        Authorization: `Bearer ${userB.token}`
      },
      data: {
        ProductId: 51,
        BasketId: String(userB.basketId),
        quantity: 1
      }
    }
  );

  expect(addResponse.status()).toBe(200);

  const addBody = await addResponse.json();
  const basketItemId = addBody.data.id;

  // STEP 4: User A attempts to modify User B's basket item
  const updateResponse = await request.put(
    `${baseURL}/api/BasketItems/${basketItemId}`,
    {
      headers: {
        Authorization: `Bearer ${userA.token}`
      },
      data: {
        quantity: 5
      }
    }
  );

  // STEP 5: Record the result
  const updateText = await updateResponse.text();

  console.log('API-TC-019 HTTP Status:', updateResponse.status());
  console.log('API-TC-019 Response:', updateText);
  console.log('User A Basket ID:', userA.basketId);
  console.log('User B Basket ID:', userB.basketId);
  console.log('Target Basket Item ID:', basketItemId);

  // Retrieve User B's basket to verify whether the change persisted
const verifyResponse = await request.get(
  `${baseURL}/rest/basket/${userB.basketId}`,
  {
    headers: {
      Authorization: `Bearer ${userB.token}`
    }
  }
);

expect(verifyResponse.status()).toBe(200);

const verifyBody = await verifyResponse.json();

// Find the basket item that User A attempted to modify
const modifiedProduct = verifyBody.data.Products.find(
  (product: any) => product.BasketItem.id === basketItemId
);

console.log(
  'API-TC-019 Persisted Quantity:',
  modifiedProduct?.BasketItem.quantity
);

console.log(
  'API-TC-019 Expected Original Quantity:',
  1
);

  // STEP 6: Verify User A is denied access
  expect(
    [401, 403, 404],
    'User A must not modify User B basket item'
  ).toContain(updateResponse.status());

});

test('API-TC-020: Reject invalid authentication token', async ({ request }) => {

  const baseURL = process.env.BASE_URL || 'http://localhost:3000';

  // Create a new test account
  const email = `ws3_invalidtoken_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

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

  // Log in to obtain the user's basket ID
  const loginResponse = await request.post(
    `${baseURL}/rest/user/login`,
    {
      data: {
        email,
        password
      }
    }
  );

  expect(loginResponse.status()).toBe(200);

  const loginBody = await loginResponse.json();
  const basketId = loginBody.authentication.bid;

  // Send request using an invalid token
  const response = await request.get(
    `${baseURL}/rest/basket/${basketId}`,
    {
      headers: {
        Authorization: 'Bearer invalid.token.signature'
      }
    }
  );

  // Capture actual response
  const responseText = await response.text();
  const contentType = response.headers()['content-type'] || '';

  console.log('API-TC-020 HTTP Status:', response.status());
  console.log('API-TC-020 Content-Type:', contentType);
  console.log('API-TC-020 Response:', responseText.slice(0, 500));

  // Verify invalid token is rejected
  expect(response.status()).toBe(401);

  // Verify private basket data is not returned
  expect(responseText).not.toContain('"Products"');

  // Validate the JSON response if applicable
  if (contentType.includes('application/json')) {
    const body = JSON.parse(responseText);

    const schema = {
      type: 'object'
    };

    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    expect(
      validate(body),
      JSON.stringify(validate.errors)
    ).toBe(true);
  }

});
