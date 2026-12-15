declare module "turndown" {
  export default class TurndownService {
    constructor(options: { headingStyle: "atx"; codeBlockStyle: "fenced" });
    turndown(input: HTMLElement): string;
  }
}
