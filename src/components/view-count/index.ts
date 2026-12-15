import { type Metadata, type ModuleLibrary } from "@divi/types";

import metadata from "./module.json";
import { ViewCountEdit } from "./edit";
import { type ViewCountAttrs } from "./types";
import { placeholderContent } from "./placeholder-content";

import "./style.css";

export const viewCount: ModuleLibrary.Module.RegisterDefinition<ViewCountAttrs> =
  {
    metadata: metadata as Metadata.Values<ViewCountAttrs>,
    placeholderContent,
    renderers: {
      edit: ViewCountEdit,
    },
  };
