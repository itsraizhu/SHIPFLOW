SELECT 'CREATE DATABASE shipflow_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'shipflow_test')\gexec
