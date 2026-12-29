import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("sweep expired codes and counters", { hours: 1 }, internal.users.sweep, {});

export default crons;
