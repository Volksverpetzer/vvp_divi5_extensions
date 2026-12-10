import { type ModuleLibrary } from "@divi/types";

export interface ShareLinkAttrs {
  module: object;
  title: object;
  text: object;
  url: object;
  buttonText: object;
  showQr: object;
  showBackground: object;
}

export type ShareLinkEditProps =
  ModuleLibrary.Module.Component.EditProps<ShareLinkAttrs>;
