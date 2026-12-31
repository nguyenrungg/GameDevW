import type { AddressInfo } from "node:net";
import { officeMap, validateMap } from "@its/shared";
import type { ServerConfig } from "./config.ts";
import { attachGateway } from "./gateway.ts";
import { createHttp } from "./http.ts";
import { TickLoop } from "./loop.ts";
import { RoomManager } from "./RoomManager.ts";
import { Sessions } from "./session.ts";

export async function startServer(config: ServerConfig) {
  const problems = validateMap(officeMap);
  if (problems.length) throw new Error(`Map "${officeMap.id}" is broken: ${problems.join("; ")}`);

  const rooms = new RoomManager(config);
  const http = createHttp(config.staticDir);
  const io = attachGateway(http, config, rooms, new Sessions(config.sessionSecret));
  const loop = new TickLoop((now) => rooms.update(now));
  await new Promise<void>((ok, no) => {
    http.once("error", no);
    http.listen(config.port, config.host, ok);
  });
  loop.start();
  return {
    port: (http.address() as AddressInfo).port,
    rooms, loop,
    async stop() {
      loop.stop();
      await io.close(); // also closes the HTTP server
    },
  };
}
