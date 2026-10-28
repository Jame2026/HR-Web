module.exports = {
  apps: [
    {
      name: 'hrmsystem',
      script: './serve.mjs',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
        BACKEND_PORT: 4000,
        BACKEND_HOST: '127.0.0.1',
      },
    },
  ],
};

