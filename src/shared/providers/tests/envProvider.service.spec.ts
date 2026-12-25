import { describe, expect, it } from 'vitest';
import { EnvProviderService } from '../envProvider.service';

describe('EnvProviderService', () => {
  it('exposes the configured values to the rest of the app', () => {
    const values: Record<string, unknown> = {
      DATABASE_HOST: 'localhost',
      DATABASE_PORT: 5432,
      DATABASE_USER: 'app',
      DATABASE_PASSWORD: 'secret',
      DATABASE_NAME: 'barberagenda',
      JWT_SECRET: 'jwt-secret',
      NODE_ENV: 'test',
      PORT: 3005,
      APP_URL: 'http://localhost:3000',
    };
    const config = { get: (key: string) => values[key] };
    const service = new EnvProviderService(config as never);

    expect(service.getDatabaseVariables()).toEqual({
      dbHost: 'localhost',
      dbPort: 5432,
      dbUser: 'app',
      dbPassword: 'secret',
      dbName: 'barberagenda',
    });
    expect(service.getJwtVariables()).toEqual({ jwtSecret: 'jwt-secret' });
    expect(service.getEnv()).toBe('test');
    expect(service.getPort()).toBe(3005);
    expect(service.getAppUrl()).toBe('http://localhost:3000');
  });
});
