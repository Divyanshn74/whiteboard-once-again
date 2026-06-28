# Visual Whiteboard — Backend API

A Spring Boot 3.x backend for a **Visual Whiteboard** application, providing a
REST API with **MongoDB** persistence and **stateless JWT** authentication.

> **Sprint 1** — API, Persistence & Security Layer.

---

## Tech Stack

| Layer              | Technology                                   |
|--------------------|----------------------------------------------|
| Language           | Java 17                                       |
| Framework          | Spring Boot 3.2.5                             |
| Persistence        | Spring Data MongoDB (`@EnableMongoAuditing`)  |
| Security           | Spring Security + JWT (jjwt 0.12.5, HS256)    |
| Build              | Maven                                         |
| Password hashing   | BCrypt                                        |

---

## Project Structure

```
src/main/java/com/whiteboard/
├── VisualWhiteboardApplication.java   # @SpringBootApplication + @EnableMongoAuditing
├── config/
│   ├── SecurityConfig.java            # Stateless JWT security filter chain
│   ├── GlobalExceptionHandler.java    # @RestControllerAdvice error handling
│   └── ResourceNotFoundException.java # 404 domain exception
├── controller/
│   ├── AuthController.java            # POST /api/auth/register, /login
│   └── BoardController.java           # CRUD: /api/boards
├── dto/
│   ├── RegisterRequest.java
│   ├── LoginRequest.java
│   ├── AuthResponse.java
│   ├── BoardRequest.java
│   └── BoardResponse.java
├── model/
│   ├── User.java                      # @Document("users")
│   └── Board.java                     # @Document("boards") with @CreatedDate/@LastModifiedDate
├── repository/
│   ├── UserRepository.java
│   └── BoardRepository.java
├── security/
│   ├── JwtTokenProvider.java          # generate / parse / validate JWT
│   ├── JwtAuthenticationFilter.java   # OncePerRequestFilter
│   ├── CustomUserDetailsService.java
│   └── SecurityUtils.java             # current-user helper
└── service/
    ├── AuthService.java
    └── BoardService.java
```

---

## Configuration

All runtime config lives in `src/main/resources/application.yml` and is
overridable with environment variables:

| Variable        | Default                          | Purpose                          |
|-----------------|----------------------------------|----------------------------------|
| `MONGO_URI`     | `mongodb://localhost:27017/whiteboard` | MongoDB connection string |
| `JWT_SECRET`    | *(dev-only base64 string)*       | HS256 signing key (≥32 bytes)    |
| `JWT_EXPIRATION_MS` | (in yml: `86400000` = 24h)   | Token validity                   |

> **Production:** always set `JWT_SECRET` and `MONGO_URI` env vars. Never
> commit real secrets.

---

## Build & Run

### Prerequisites
- Java 17+
- Maven 3.8+
- A running MongoDB instance (local or Atlas)

### Build
```bash
mvn clean package -DskipTests
```

### Run
```bash
# Local MongoDB on default port
java -jar target/visual-whiteboard-0.0.1-SNAPSHOT.jar

# OR with a custom MongoDB Atlas URI + secret
MONGO_URI="mongodb+srv://user:pass@cluster.example/whiteboard" \
JWT_SECRET="your-very-long-random-secret-string-256-bits" \
java -jar target/visual-whiteboard-0.0.1-SNAPSHOT.jar
```

The API starts on **http://localhost:8080**.

---

## API Endpoints

### Authentication (public)

| Method | Path                  | Body              | Description            |
|--------|-----------------------|-------------------|------------------------|
| POST   | `/api/auth/register`  | `RegisterRequest` | Create user → get JWT  |
| POST   | `/api/auth/login`     | `LoginRequest`    | Authenticate → get JWT |

### Boards (JWT required — `Authorization: Bearer <token>`)

| Method | Path               | Body           | Description                       |
|--------|--------------------|----------------|-----------------------------------|
| POST   | `/api/boards`      | `BoardRequest` | Create an empty board             |
| GET    | `/api/boards/{id}` | —              | Fetch one board (owner only)      |
| GET    | `/api/boards`      | —              | List the caller's boards          |
| PUT    | `/api/boards/{id}` | `BoardRequest` | Update canvasState / title        |
| DELETE | `/api/boards/{id}` | —              | Delete a board (owner only)       |

---

## Manual Testing Protocol

The four flows below cover the core Sprint 1 acceptance path:
**Register → Login → Create Board → Update Board**.

> Replace `<JWT>` with the actual token returned by the register/login calls.
> All examples assume the API runs on `http://localhost:8080`.

### 1. User Registration

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice",
    "email": "alice@example.com",
    "password": "secret123"
  }'
```

**Expected `201 Created` response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9....<long JWT>....",
  "tokenType": "Bearer",
  "userId": "6661a2b3c4d5e6f7a8b9c0d1",
  "username": "alice"
}
```

### 2. User Login (to get the JWT)

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice",
    "password": "secret123"
  }'
```

**Expected `200 OK` response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9....<long JWT>....",
  "tokenType": "Bearer",
  "userId": "6661a2b3c4d5e6f7a8b9c0d1",
  "username": "alice"
}
```

### 3. Create a New (Empty) Board

```bash
curl -X POST http://localhost:8080/api/boards \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT>" \
  -d '{
    "title": "My First Whiteboard"
  }'
```

**Expected `201 Created` response:**
```json
{
  "id": "6661a3b4c5d6e7f8a9b0c1d2",
  "ownerId": "6661a2b3c4d5e6f7a8b9c0d1",
  "title": "My First Whiteboard",
  "canvasState": "{}",
  "createdAt": "2026-06-28T16:50:00Z",
  "updatedAt": "2026-06-28T16:50:00Z"
}
```

### 4. Update the Board's Canvas State

```bash
curl -X PUT http://localhost:8080/api/boards/<BOARD_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT>" \
  -d '{
    "title": "My First Whiteboard",
    "canvasState": "{\"shapes\":[{\"type\":\"rect\",\"x\":10,\"y\":20,\"w\":100,\"h\":80}]}"
  }'
```

**Expected `200 OK` response:**
```json
{
  "id": "6661a3b4c5d6e7f8a9b0c1d2",
  "ownerId": "6661a2b3c4d5e6f7a8b9c0d1",
  "title": "My First Whiteboard",
  "canvasState": "{\"shapes\":[{\"type\":\"rect\",\"x\":10,\"y\":20,\"w\":100,\"h\":80}]}",
  "createdAt": "2026-06-28T16:50:00Z",
  "updatedAt": "2026-06-28T16:51:30Z"
}
```

### Bonus: Retrieve the Board & List Boards

```bash
# Get one board
curl -X GET http://localhost:8080/api/boards/<BOARD_ID> \
  -H "Authorization: Bearer <JWT>"

# List all boards owned by the current user
curl -X GET http://localhost:8080/api/boards \
  -H "Authorization: Bearer <JWT>"
```

---

## Postman Collection (JSON to paste into Postman)

Import the block below into Postman
(*File → Import → Raw text*) to get all endpoints pre-configured.
Manually replace `{{JWT}}` and `{{BOARD_ID}}` after the register/login/create steps.

```json
{
  "info": { "name": "Visual Whiteboard API", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json" },
  "variable": [
    { "key": "BASE_URL", "value": "http://localhost:8080" },
    { "key": "JWT", "value": "" },
    { "key": "BOARD_ID", "value": "" }
  ],
  "item": [
    {
      "name": "1. Register",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": { "raw": "{{BASE_URL}}/api/auth/register", "host": ["{{BASE_URL}}"], "path": ["api","auth","register"] },
        "body": { "mode": "raw", "raw": "{\n  \"username\": \"alice\",\n  \"email\": \"alice@example.com\",\n  \"password\": \"secret123\"\n}" }
      }
    },
    {
      "name": "2. Login",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": { "raw": "{{BASE_URL}}/api/auth/login", "host": ["{{BASE_URL}}"], "path": ["api","auth","login"] },
        "body": { "mode": "raw", "raw": "{\n  \"username\": \"alice\",\n  \"password\": \"secret123\"\n}" }
      }
    },
    {
      "name": "3. Create Board",
      "request": {
        "method": "POST",
        "header": [
          { "key": "Content-Type", "value": "application/json" },
          { "key": "Authorization", "value": "Bearer {{JWT}}" }
        ],
        "url": { "raw": "{{BASE_URL}}/api/boards", "host": ["{{BASE_URL}}"], "path": ["api","boards"] },
        "body": { "mode": "raw", "raw": "{\n  \"title\": \"My First Whiteboard\"\n}" }
      }
    },
    {
      "name": "4. Update Board Canvas",
      "request": {
        "method": "PUT",
        "header": [
          { "key": "Content-Type", "value": "application/json" },
          { "key": "Authorization", "value": "Bearer {{JWT}}" }
        ],
        "url": { "raw": "{{BASE_URL}}/api/boards/{{BOARD_ID}}", "host": ["{{BASE_URL}}"], "path": ["api","boards","{{BOARD_ID}}"] },
        "body": { "mode": "raw", "raw": "{\n  \"title\": \"My First Whiteboard\",\n  \"canvasState\": \"{\\\"shapes\\\":[{\\\"type\\\":\\\"rect\\\",\\\"x\\\":10,\\\"y\\\":20,\\\"w\\\":100,\\\"h\\\":80}]}\"\n}" }
      }
    },
    {
      "name": "5. Get Board",
      "request": {
        "method": "GET",
        "header": [{ "key": "Authorization", "value": "Bearer {{JWT}}" }],
        "url": { "raw": "{{BASE_URL}}/api/boards/{{BOARD_ID}}", "host": ["{{BASE_URL}}"], "path": ["api","boards","{{BOARD_ID}}"] }
      }
    },
    {
      "name": "6. List My Boards",
      "request": {
        "method": "GET",
        "header": [{ "key": "Authorization", "value": "Bearer {{JWT}}" }],
        "url": { "raw": "{{BASE_URL}}/api/boards", "host": ["{{BASE_URL}}"], "path": ["api","boards"] }
      }
    }
  ]
}
```

---

## Security Notes

- **Stateless**: no HTTP session is created; every request is authenticated
  purely from the JWT in the `Authorization` header.
- **BCrypt** password hashing; plain-text passwords are never stored.
- **Owner-scoped access**: a board can only be read/updated/deleted by the
  user that created it. Other users receive `404` (existence is not leaked).
- **CORS** is permissive for development; tighten `allowedOrigins` for
  production.
- **Validation** is enforced via `jakarta.validation` annotations on the
  DTOs and translated into `400` responses by `GlobalExceptionHandler`.
