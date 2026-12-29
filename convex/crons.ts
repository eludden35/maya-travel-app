import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("sweep expired codes and counters", { hours: 1 }, internal.users.sweep, {});
crons.interval("sweep unused photos", { hours: 6 }, internal.images.sweepUnused, {});

export default crons;
