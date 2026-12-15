import { type ModuleLibrary } from "@divi/types";

export interface ViewCountAttrs {
  module: object;
  statsUrl: object;
  minViews: object;
}

export type ViewCountEditProps =
  ModuleLibrary.Module.Component.EditProps<ViewCountAttrs>;
