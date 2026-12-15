import React, { type ReactElement } from "react";
import { iconStyle } from "../style";

// Icon data for Divi icon library — an eye (views). Drawn like Divi's own
// module icons (filled shapes on a 16×16 grid), in the VVP accent colour
// from ../style.
export const name = "vvp/view-count-icon";
export const viewBox = "0 0 16 16";
export const component = (): ReactElement => (
  <g>
    <path
      style={iconStyle}
      fillRule="evenodd"
      d="M8,3C4.4,3,1.6,5.4,.5,8c1.1,2.6,3.9,5,7.5,5s6.4-2.4,7.5-5C14.4,5.4,11.6,3,8,3z M8,4.4c2.6,0,4.8,1.6,5.9,3.6C12.8,10,10.6,11.6,8,11.6S3.2,10,2.1,8C3.2,6,5.4,4.4,8,4.4z M8,5.4a2.6,2.6,0,1,0,0,5.2a2.6,2.6,0,0,0,0-5.2z"
    />
  </g>
);
