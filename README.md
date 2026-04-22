# IbridgeMobile

React Native app (`com.ibridgemobile`) for the iBridge learner experience. This folder is self-contained; **backend and web code are unchanged**.

## Requirements

- Node.js **>= 22.11** (see `package.json` `engines`) for full CLI/metro compatibility
- Android Studio / Xcode for native builds

## Security (implemented)

- **Encrypted storage** (`react-native-encrypted-storage`) for tokens via `src/services/security/secureStorage.ts`
- **HTTP clients** with timeouts and normalized errors: `src/services/http/createHttpClient.ts`, `src/services/http/clients.ts`
- **Central error handling**: `AppError`, `parseAxiosError`, sanitized logging in `src/utils/error/`

Configure API bases in `src/config/env.ts` (or inject via your preferred env mechanism before release builds).

## Scripts

```bash
npm start
npm run android
npm run ios
```

## Package ID

- **Android** `applicationId`: `com.ibridgemobile`
- **iOS** `PRODUCT_BUNDLE_IDENTIFIER`: `com.ibridgemobile`
