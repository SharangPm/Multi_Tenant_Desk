import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import { ticketScope } from '../src/routes/index.js';
import { tenant } from '../src/middleware/auth.js';
import { errors } from '../src/middleware/errors.js';
const frontendOrigin = 'https://multi-tenant-desk.vercel.app';
process.env.CLIENT_URL = frontendOrigin;
const { default: app } = await import('../src/app.js');
describe('ResolveDesk API boundary', () => {
  test('health endpoint is public', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ status: 'unavailable', database: 'disconnected' });
  });
  test('ticket routes require authentication', async () => {
    const r = await request(app).get('/api/tickets');
    expect(r.status).toBe(401);
  });
  test('allowed frontend preflight receives explicit CORS policy before routes', async () => {
    const r = await request(app)
      .options('/api/auth/login')
      .set('Origin', frontendOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');
    expect(r.status).toBe(204);
    expect(r.headers['access-control-allow-origin']).toBe(frontendOrigin);
    expect(r.headers['access-control-allow-credentials']).toBeUndefined();
    expect(
      r.headers['access-control-allow-methods'].split(',').map((method) => method.trim()),
    ).toEqual([
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ]);
    expect(r.headers['access-control-allow-headers']).toBe(
      'Content-Type, Authorization',
    );
  });
  test('unconfigured frontend origins receive no CORS permission', async () => {
    const r = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://unapproved.example')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');
    expect(r.status).toBe(503);
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
  test('authenticated requests require a valid tenant and role claim', async () => {
    const token = jwt.sign(
      { id: 'u', role: 'Admin' },
      process.env.JWT_ACCESS_SECRET || 'dev-access-secret',
    );
    const r = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${token}`);
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ message: 'Authentication required' });
  });
  test('database-dependent ticket requests fail explicitly when MongoDB is unavailable', async () => {
    const token = jwt.sign(
      { id: 'u', organizationId: 'org', role: 'Customer' },
      process.env.JWT_ACCESS_SECRET || 'dev-access-secret',
    );
    const r = await request(app)
      .post('/api/tickets')
      .set('Origin', frontendOrigin)
      .set('Authorization', `Bearer ${token}`);
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ message: 'Database unavailable' });
    expect(r.headers['access-control-allow-origin']).toBe(frontendOrigin);
  });
  test('ticket scope limits customers to their own tenant records', () => {
    expect(
      ticketScope({ id: 'customer-a', role: 'Customer' }, 'organization-a'),
    ).toEqual({ organizationId: 'organization-a', customerId: 'customer-a' });
    expect(
      ticketScope({ id: 'agent-a', role: 'Agent' }, 'organization-a'),
    ).toEqual({ organizationId: 'organization-a' });
  });
  test('tenant middleware takes organization id from the verified user', () => {
    const req = {
      user: { organizationId: 'trusted-organization' },
      body: { organizationId: 'client-organization' },
    };
    tenant(req, {}, () => {});
    expect(req.organizationId).toBe('trusted-organization');
  });
  test('database connection failures return a clear 503 response', () => {
    const error = new Error('connection unavailable');
    error.name = 'MongooseServerSelectionError';
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    errors(error, {}, res, () => {});
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ message: 'Database unavailable' });
    log.mockRestore();
  });
});
