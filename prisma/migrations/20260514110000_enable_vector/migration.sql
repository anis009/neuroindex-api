-- Enable pgvector (requires CREATEROLE/superuser on some hosts; neuroindexuser in Docker is superuser.)
CREATE EXTENSION IF NOT EXISTS vector;
