/** Runs one maintenance pass from a server cron: npm run notifications:tick */
import { tick } from "../src/server/modules/notifications.service.server";

console.log(JSON.stringify(await tick()));
process.exit(0);
