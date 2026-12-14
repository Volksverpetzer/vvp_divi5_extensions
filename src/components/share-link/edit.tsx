import React, { type ReactElement } from "react";
import { ModuleContainer } from "@divi/module";
import { type ShareLinkEditProps } from "./types";
import { ModuleStyles } from "./styles";
import { moduleClassnames } from "./module-classnames";
import { ModuleScriptData } from "./module-script-data";
import { ShareLinkApp } from "./App";
import { safeShareUrl } from "./share-url";
import { isOn } from "./constants";

export const ShareLinkEdit = (props: ShareLinkEditProps): ReactElement => {
  const { attrs, elements, id, name } = props;
  const a = attrs as any;

  const title = a.title?.innerContent?.desktop?.value ?? "";
  const text = a.text?.innerContent?.desktop?.value ?? "";
  const url = a.url?.innerContent?.desktop?.value ?? "";
  const buttonText = a.buttonText?.innerContent?.desktop?.value ?? "";
  const showUrl = isOn(a.showUrl?.innerContent?.desktop?.value);
  const showQr = isOn(a.showQr?.innerContent?.desktop?.value);
  const showBackground = isOn(a.showBackground?.innerContent?.desktop?.value);

  // The VB app window shows the page itself; the pathname drops `?et_fb=1`.
  const fallback = window.location.origin + window.location.pathname;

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

      <ShareLinkApp
        title={title}
        text={text}
        url={safeShareUrl(url, fallback, window.location.origin)}
        buttonText={buttonText}
        showUrl={showUrl}
        showQr={showQr}
        showBackground={showBackground}
        track={false}
      />
    </ModuleContainer>
  );
};
