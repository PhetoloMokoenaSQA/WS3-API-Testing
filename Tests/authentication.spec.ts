
import { test, expect } from '@playwright/test';
import Ajv from 'ajv';

test('API-TC-005: Register user with valid details', async ({ request }) => {

  // Generate a unique email for every test execution
  const email = `ws3_${Date.now()}@example.com`;

  // Registration request body
  const registrationData = {
    email: email,
    password: 'TestPassword123!',
    passwordRepeat: 'TestPassword123!',
    securityQuestion: {
      id: 1
    },
    securityAnswer: 'TestAnswer123'
  };

  // Send registration request
  const response = await request.post(
    'http://localhost:3000/api/Users/',
    {
      data: registrationData
    }
  );

  // Verify HTTP status
  expect(response.status()).toBe(201);

  // Verify JSON response header
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Read response body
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
        type: 'object',
        required: ['id', 'email', 'role', 'isActive'],
        properties: {
          id: { type: 'integer' },
          email: { type: 'string' },
          role: { type: 'string' },
          isActive: { type: 'boolean' }
        }
      }
    }
  };

  // Validate JSON Schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify registered user information
  expect(body.data.email).toBe(email);
  expect(body.data.role).toBe('customer');
  expect(body.data.isActive).toBe(true);

});
test('API-TC-006: Register user without email', async ({ request }) => {

  // Registration payload deliberately excludes email
  const registrationData = {
    password: 'TestPassword123!',
    passwordRepeat: 'TestPassword123!',
    securityQuestion: {
      id: 1
    },
    securityAnswer: 'TestAnswer123'
  };

  // Send registration request
  const response = await request.post(
    'http://localhost:3000/api/Users/',
    {
      data: registrationData
    }
  );

    const responseBody = await response.text();

    console.log('API-TC-006 status:', response.status());
    console.log('API-TC-006 response:', await response.text());

  // Verify that registration is rejected
  expect([400, 422]).toContain(response.status());

  // Verify JSON response
  expect(response.headers()['content-type'])
    .toContain('application/json');

  // Read response
  const body = await response.json();

  // Define error response schema
  const schema = {
    type: 'object',
    required: ['status'],
    properties: {
      status: {
        type: 'string'
      },
      message: {
        type: 'string'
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

});
test('API-TC-007: Reject registration with duplicate email', async ({ request }) => {

  // Generate a unique email for this test
  const email = `duplicate_${Date.now()}@example.com`;

  const registrationData = {
    email: email,
    password: 'TestPassword123!',
    passwordRepeat: 'TestPassword123!',
    securityQuestion: {
      id: 1
    },
    securityAnswer: 'TestAnswer123'
  };

  // Step 1: Register the first account
  const firstResponse = await request.post(
    'http://localhost:3000/api/Users/',
    {
      data: registrationData
    }
  );

  // Verify first registration succeeds
  expect(firstResponse.status()).toBe(201);

  const firstBody = await firstResponse.json();

  expect(firstBody.status).toBe('success');
  expect(firstBody.data.email).toBe(email);

  // Step 2: Attempt registration using the same email
  const duplicateResponse = await request.post(
    'http://localhost:3000/api/Users/',
    {
      data: registrationData
    }
  );

  // Verify duplicate registration is rejected
  expect([400, 409, 422]).toContain(duplicateResponse.status());

  // Verify the response is JSON
  expect(duplicateResponse.headers()['content-type'])
    .toContain('application/json');

  // Read error response
  const duplicateBody = await duplicateResponse.json();

  console.log(
  'API-TC-007 duplicate status:',
  duplicateResponse.status()
);

console.log(
  'API-TC-007 duplicate response:',
  JSON.stringify(duplicateBody, null, 2)
);

  // Define expected error schema
  const schema = {
  type: 'object',
  required: ['message', 'errors'],
  properties: {
    message: {
      type: 'string'
    },
    errors: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['field', 'message'],
        properties: {
          field: {
            type: 'string'
          },
          message: {
            type: 'string'
          }
        }
      }
    }
  }
  
};
expect(duplicateBody.message).toBe('Validation error');

expect(
  duplicateBody.errors.some(
    (error: { field: string; message: string }) =>
      error.field === 'email' &&
      error.message === 'email must be unique'
  )
).toBe(true);

  // Validate JSON Schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(duplicateBody),
    JSON.stringify(validate.errors)
  ).toBe(true);

});

test('API-TC-008: Login with valid credentials', async ({ request }) => {

  // Generate a unique test account
  const email = `ws3_login_${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  // Register the test account
  const registrationResponse = await request.post(
    'http://localhost:3000/api/Users/',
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

  // Confirm registration succeeded
  expect(registrationResponse.status()).toBe(201);

  // Log in using the registered account
  const loginResponse = await request.post(
    'http://localhost:3000/rest/user/login',
    {
      data: {
        email,
        password
      }
    }
  );

  // Verify login status
  expect(loginResponse.status()).toBe(200);

  // Verify response Content-Type
  expect(loginResponse.headers()['content-type'])
    .toContain('application/json');

  // Read login response
  const body = await loginResponse.json();

  // Define login response schema
  const schema = {
    type: 'object',
    required: ['authentication'],
    properties: {
      authentication: {
        type: 'object',
        required: ['token'],
        properties: {
          token: {
            type: 'string',
            minLength: 1
          }
        }
      }
    }
  };

  // Validate JSON Schema
  const ajv = new Ajv();
  const validate = ajv.compile(schema);

  expect(
    validate(body),
    JSON.stringify(validate.errors)
  ).toBe(true);

  // Verify authentication token exists
  expect(body.authentication.token.length).toBeGreaterThan(0);

});

test('API-TC-009: Login with incorrect password', async ({ request }) => {

  // Generate a unique account
  const email = `ws3_wrongpassword_${Date.now()}@example.com`;
  const correctPassword = 'TestPassword123!';

  // Register the account
  const registrationResponse = await request.post(
    'http://localhost:3000/api/Users/',
    {
      data: {
        email,
        password: correctPassword,
        passwordRepeat: correctPassword,
        securityQuestion: {
          id: 1
        },
        securityAnswer: 'TestAnswer123'
      }
    }
  );

  expect(registrationResponse.status()).toBe(201);

  // Attempt login using an incorrect password
  const loginResponse = await request.post(
    'http://localhost:3000/rest/user/login',
    {
      data: {
        email,
        password: 'WrongPassword999!'
      }
    }
  );

  // Verify authentication is rejected
  expect([400, 401]).toContain(loginResponse.status());

  // Verify incorrect credentials are rejected
expect(loginResponse.status()).toBe(401);

// Verify the actual response Content-Type
expect(loginResponse.headers()['content-type'])
  .toContain('text/html');

// Read the response as text
const responseBody = await loginResponse.text();

// Verify the authentication error message
expect(responseBody.trim()).toBe('Invalid email or password.');

// Verify that no authentication token was returned
expect(responseBody).not.toContain('"token"');

});

test('API-TC-010: Login with unknown account', async ({ request }) => {

  // Generate an email that should not exist
  const unknownEmail =
    `unknown_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

  // Attempt login using an unregistered account
  const response = await request.post(
    'http://localhost:3000/rest/user/login',
    {
      data: {
        email: unknownEmail,
        password: 'TestPassword123!'
      }
    }
  );

  // Verify login is rejected
  expect(response.status()).toBe(401);

  // Verify response Content-Type
  expect(response.headers()['content-type'])
    .toContain('text/html');

  // Read response as text
  const responseBody = await response.text();

  // Verify the authentication error message
  expect(responseBody.trim()).toBe('Invalid email or password.');

  // Verify no authentication token was returned
  expect(responseBody).not.toContain('"token"');

});