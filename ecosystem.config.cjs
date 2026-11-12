module.exports = {
  apps: [
    {
      name: 'hrmsystem',
      script: './backend/dist/server.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
        DISABLE_EMBEDDED_REDIS: 'true',
      },
    },
  ],
};

