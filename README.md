# NeuroIndex API

A **semantic document indexing and search** API built with [NestJS](https://nestjs.com/). Upload documents (text, PDF, Office files, images), which are automatically chunked, embedded via [Ollama](https://ollama.com/), and stored in PostgreSQL with [pgvector](https://github.com/pgvector/pgvector) for fast vector similarity search.

## Features

- **📄 Multi-format ingestion** — Supports text files, Markdown, PDF, Office documents (DOCX, XLSX, PPTX, ODT, etc.) via `officeparser`, and images via Tesseract.js OCR.
- **🧠 Semantic search** — Natural-language queries over document content using vector embeddings and cosine distance (`<=>` operator in pgvector).
- **⚡ Automatic chunking** — Long documents are split into overlapping text chunks for precise search results.
- **🚀 Async queue** — Background job processing with BullMQ (Redis) for scalable ingestion.
- **🗄️ PostgreSQL + pgvector** — All documents, chunks, and embeddings stored in a single PostgreSQL database with the pgvector extension.

## Architecture

```mermaid
flowchart LR
    Client[Client] --> API[NestJS API]
    API --> Upload[Upload Endpoint]
    Upload --> Extract[File Extraction]
    Extract --> Chunk[Text Chunking]
    Chunk --> Embed[Ollama Embeddings]
    Embed --> Store[(PostgreSQL + pgvector)]
    Client --> Search[Search Endpoint]
    Search --> QEmbed[Ollama Embeddings]
    QEmbed --> Query[(pgvector Similarity Search)]
    Query --> Results[Ranked Results]
```

## Tech Stack

| Category           | Technology                                                   |
| ------------------ | ------------------------------------------------------------ |
| Framework          | [NestJS](https://nestjs.com/) 11 + TypeScript                |
| Database           | PostgreSQL 16 + [pgvector](https://github.com/pgvector/pgvector) |
| ORM                | [Prisma](https://www.prisma.io/) 7 + raw SQL for vector ops  |
| Embeddings         | [Ollama](https://ollama.com/) (e.g. `nomic-embed-text`, 768d) |
| OCR                | [Tesseract.js](https://github.com/naptha/tesseract.js)       |
| Office parsing     | [officeparser](https://github.com/rozaxe/officeparser)       |
| Queue              | [BullMQ](https://bullmq.io/) (Redis)                         |
| Validation         | `class-validator` + `class-transformer`                      |
| Container          | Docker Compose (PostgreSQL + pgvector)                       |

## Prerequisites

- **Node.js** >= 20
- **Yarn** (or npm / pnpm)
- **Ollama** — running locally or remotely with an embedding model pulled (e.g. `ollama pull nomic-embed-text`)
- **Docker** — for PostgreSQL with pgvector (optional, you can point to an existing instance)

## Getting Started

### 1. Clone and install

```bash
git clone <repo-url> neuroindex-api
cd neuroindex-api
yarn install
```

### 2. Start PostgreSQL (Docker)

```bash
docker compose up -d
```

This starts PostgreSQL 16 with pgvector on port **5434** (configurable in `docker-compose.yml`). The `docker/postgres-init/01-extensions.sql` script automatically enables the `vector` extension on first run.

### 3. Configure environment

Create a `.env` file:

```env
# Database
DB_HOST=localhost
DB_PORT=5434
DB_USERNAME=neuroindexuser
DB_PASSWORD=anis@537
DB_NAME=neuroindex

# Ollama
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=nomic-embed-text

# Server
PORT=3000
UPLOAD_DIR=./uploads
```

### 4. Run database migrations

```bash
yarn prisma:generate
npx prisma migrate deploy
```

### 5. Start the dev server

```bash
yarn start:dev
```

The API is now available at `http://localhost:3000`.

## API Endpoints

### `POST /documents/upload`

Upload a file for ingestion.

- **Content-Type:** `multipart/form-data`
- **Body:** `file` field (max 25 MB)
- **Supported types:** Plain text, Markdown, PDF, Office documents (DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, ODP, RTF), images (PNG, JPG, GIF, WebP, etc.)

**Response:**

```json
{
  "documentId": "uuid",
  "chunkCount": 42,
  "status": "ready",
  "extractionMethod": "officeparser"
}
```

### `POST /search`

Perform a semantic search across all ingested documents.

**Request body:**

```json
{
  "query": "What is machine learning?",
  "limit": 10
}
```

- `query` (string, required, 1–8000 characters) — natural-language query
- `limit` (number, optional, 1–50, default 10) — max results

**Response:**

```json
{
  "query": "What is machine learning?",
  "limit": 10,
  "hits": [
    {
      "chunkId": "uuid",
      "documentId": "uuid",
      "fileName": "notes.pdf",
      "filePath": "/uploads/uuid.pdf",
      "chunkIndex": 3,
      "content": "Machine learning is a subset of artificial intelligence...",
      "score": 0.87
    }
  ]
}
```

Results are ordered by relevance score (higher = more similar).

## Project Structure

```
src/
├── main.ts                          # Application bootstrap
├── app.module.ts                    # Root module
├── documents/
│   ├── documents.module.ts
│   ├── documents.controller.ts      # POST /documents/upload
│   ├── documents.service.ts         # Ingestion pipeline
│   └── file-extraction.service.ts   # Text extraction (OCR, Office, text)
├── embeddings/
│   ├── embeddings.module.ts
│   └── embeddings.service.ts        # Ollama embed client
├── ingestion/
│   ├── ingestion.module.ts
│   ├── ingestion.controller.ts
│   └── ingestion.service.ts         # (reserved for BullMQ queue)
├── search/
│   ├── search.module.ts
│   ├── search.controller.ts         # POST /search
│   ├── search.service.ts            # pgvector similarity search
│   └── dto/
│       └── search-query.dto.ts
├── lib/
│   ├── chunk-text.ts                # Overlapping text chunker
│   ├── vector-sql.ts                # pgvector literal helper
│   └── storage-extension.ts         # File extension resolution
└── prisma/
    ├── prisma.module.ts
    └── prisma.service.ts            # Prisma client wrapper
```

## Database Schema

```mermaid
erDiagram
    Document {
        string id PK
        string fileName
        string mimeType
        string storagePath
        string status
        datetime createdAt
    }
    DocumentChunk {
        string id PK
        string documentId FK
        int chunkIndex
        string content
        vector embedding
        datetime createdAt
    }
    Document ||--o{ DocumentChunk : has
```

- `DocumentChunk.embedding` is a `vector(768)` column matching the `nomic-embed-text` model output dimensions.
- Queries use the **cosine distance** operator (`<=>`) for similarity ranking.

## Scripts

| Command               | Description                     |
| --------------------- | ------------------------------- |
| `yarn start`          | Start production server         |
| `yarn start:dev`      | Start with watch mode           |
| `yarn build`          | Compile the project             |
| `yarn test`           | Run unit tests                  |
| `yarn test:e2e`       | Run end-to-end tests            |
| `yarn test:cov`       | Run tests with coverage         |
| `yarn lint`           | Lint source files               |
| `yarn prisma:generate`| Generate Prisma client          |

## License

UNLICENSED — proprietary.
