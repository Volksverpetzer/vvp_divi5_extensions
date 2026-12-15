import React, { type ReactElement } from "react";
import { ModuleContainer } from "@divi/module";
import { type ViewCountEditProps } from "./types";
import { ModuleStyles } from "./styles";
import { moduleClassnames } from "./module-classnames";
import { ModuleScriptData } from "./module-script-data";
import { formatCount } from "./view-count";

/** Sample number for the builder; the live count only exists on the page. */
const SAMPLE_COUNT = 4812;

export const ViewCountEdit = (props: ViewCountEditProps): ReactElement => {
  const { attrs, elements, id, name } = props;

  return (
    <ModuleContainer
      attrs={attrs}
      elements={elements}
      id={id}
      name={name}
      stylesComponent={ModuleStyles}
      classnamesFunction={moduleClassnames}
      scriptDataComponent={ModuleScriptData}
    >
      {elements.styleComponents({ attrName: "module" })}

      <div className="vvp-view-count">
        <span className="vvp-view-count__label">Aufrufe: </span>
        <span className="vvp-view-count__value">
          {formatCount(SAMPLE_COUNT)}
        </span>
        <span className="vvp-view-count__label">, ausblenden</span>
      </div>
    </ModuleContainer>
  );
};
