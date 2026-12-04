/** A CSS `url("...")` value. Quotes, backslashes and line breaks in the path are escaped so the string cannot end early and add its own CSS. */
export function cssUrl(path: string): string {
  return `url("${path.replace(/["\\\n\r\f]/g, (c) => (c === '"' || c === "\\" ? `\\${c}` : `\\${c.charCodeAt(0).toString(16)} `))}")`;
}
