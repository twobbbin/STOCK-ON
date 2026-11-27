# STOCK:ON

전자결재 기반 스마트 재고·물류 관리 시스템

## 1. 프로젝트 소개

중소 유통기업의 발주, 전자결재, 입고, 출고 및 재고 관리 업무를 통합하여 관리하는 웹 기반 시스템입니다.

- 개발 기간: 2026.11.24 ~ 2026.12.10
- 개발 인원: 4명

## 2. 기술 스택

| 구분 | 기술 |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Java 21, Spring Boot 4.0.10 |
| Security | Spring Security, JWT, BCrypt |
| ORM / SQL Mapper | MyBatis |
| Database | MySQL 8.0 |
| Build Tool | Gradle Wrapper, npm |
| IDE | Visual Studio Code |
| Version Control | Git, GitHub |

## 3. 프로젝트 구조

```text
STOCK-ON/
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/stockon/
│   │   │   └── resources/
│   │   └── test/
│   ├── gradle/
│   ├── build.gradle
│   ├── gradle.properties
│   ├── gradlew
│   ├── gradlew.bat
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
├── database/
│   └── stockon_schema.sql
├── docs/
├── .gitignore
└── README.md
```

## 4. 팀원별 담당 기능

| 담당자 | 담당 기능 | 개발 브랜치 |
|---|---|---|
| 이효빈 | 인증, 권한, 사원·부서 관리, 감사 로그 | feature/auth-admin |
| 최재하 | 발주, 전자결재, 거래처 관리 | feature/purchase |
| 이시현 | 품목, 입고, 재고, 재고 실사 | feature/inventory |
| 김상원 | 출고 요청, LOT 차감, FIFO/FEFO | feature/outbound |

## 5. 개발 환경 설정

### 5.1 필수 설치 프로그램

- Java JDK 21
- Node.js 22
- MySQL 8.0
- MySQL Workbench
- Git
- Visual Studio Code

VS Code 권장 확장 프로그램:

- Extension Pack for Java
- Spring Boot Extension Pack
- Gradle for Java
- ESLint
- Prettier

별도의 Conda 가상환경이나 Gradle 설치는 필요하지 않습니다.

### 5.2 프로젝트 다운로드

```powershell
git clone <GitHub Repository 주소>
cd STOCK-ON
```

본인의 담당 브랜치로 이동합니다.

```powershell
git switch feature/auth-admin
```

### 5.3 DB 설정

1. MySQL Workbench를 실행합니다.
2. 로컬 MySQL 서버에 접속합니다.
3. `database/stockon_schema.sql` 파일을 실행합니다.
4. stockon 데이터베이스와 16개 테이블이 생성되었는지 확인합니다.

### 5.4 백엔드 환경변수 설정

```powershell
cd backend
Copy-Item .env.example .env
```

생성된 `.env` 파일에 본인의 MySQL 접속 정보를 입력합니다.

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_NAME=stockon
DB_USERNAME=root
DB_PASSWORD=본인의_MySQL_비밀번호
```

`.env` 파일은 GitHub에 업로드하지 않습니다.

### 5.5 백엔드 실행 및 테스트

Gradle 환경 확인:

```powershell
.\gradlew.bat --version
```

DB 연결 및 MyBatis 조회 테스트:

```powershell
.\gradlew.bat test --tests "com.stockon.DatabaseConnectionTest" --info
```

백엔드 서버 실행:

```powershell
.\gradlew.bat bootRun
```

서버 주소: http://localhost:8080

### 5.6 프론트엔드 실행

새로운 터미널에서 프로젝트 최상위 폴더를 기준으로 실행합니다.

```powershell
cd frontend
npm install
npm run dev
```

터미널에 출력된 Local 주소로 접속합니다.

## 6. Git 협업 규칙

### 6.1 브랜치 구성

- main: 최종 안정 버전
- develop: 개발 기능 통합
- feature/*: 담당자별 기능 개발

main과 develop 브랜치에 직접 Push하지 않고 Pull Request를 통해 병합합니다.

### 6.2 개발 시작 전

```powershell
git switch 본인의_브랜치
git fetch origin
git merge origin/develop
```

### 6.3 개발 완료 후

```powershell
git add .
git commit -m "feat: 구현한 기능 설명"
git push origin 본인의_브랜치
```

GitHub에서 본인의 feature 브랜치를 develop 브랜치로 병합하는 Pull Request를 생성합니다.

### 6.4 커밋 메시지 규칙

| Prefix | 설명 |
|---|---|
| feat | 새로운 기능 추가 |
| fix | 오류 수정 |
| refactor | 코드 리팩토링 |
| docs | 문서 작성 및 수정 |
| style | 코드 형식 및 UI 수정 |
| test | 테스트 코드 작성 |
| chore | 개발 환경 및 설정 변경 |

## 7. 공통 개발 규칙

- 담당 도메인 패키지를 기준으로 개발합니다.
- Controller, Service, Mapper, Domain, DTO 계층을 분리합니다.
- MyBatis XML Mapper를 사용합니다.
- 공통 파일 수정 시 팀원과 사전에 협의합니다.
- DB 스키마 변경 시 팀원 전체에게 공유합니다.
- 재고 변경과 관련된 기능은 트랜잭션 및 동시성 제어를 고려합니다.
- 비밀번호, JWT Secret Key 등 민감한 정보는 환경변수로 관리합니다.

## 8. GitHub 업로드 제외 대상

- .env
- node_modules/
- dist/
- build/
- .gradle/
- IDE 개인 설정 파일

환경변수 공유가 필요한 경우 `.env.example` 파일을 사용합니다.
