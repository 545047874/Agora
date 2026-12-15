import { SearchIndex, type Request, type Reply } from "./index";
const index = new SearchIndex();
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.type === "sync") index.sync(data.added, data.removed);
  else {
    const reply: Reply = {
      version: data.version,
      hits: index.search(data.query),
    };
    self.postMessage(reply);
  }
};
