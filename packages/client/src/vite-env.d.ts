/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** "1" only in the build used by Playwright. */
  readonly VITE_E2E?: string;
}

interface Window {
  __game?: {
    snapshot(): ReturnType<import("./game/GameClient.ts").GameClient["debugSnapshot"]>;
    stage: import("./game/GameClient.ts").GameClient["debugStage"];
    sound: import("./game/GameClient.ts").GameClient["debugSound"];
  };
}
