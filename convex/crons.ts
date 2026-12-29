import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("sweep expired codes and counters", { hours: 1 }, internal.users.sweep, {});
crons.interval("sweep unused photos", { hours: 6 }, internal.images.sweepUnused, {});
crons.interval("sweep old alerts", { hours: 24 }, internal.users.sweepAlerts, {});
crons.interval("sweep unused link previews", { hours: 6 }, internal.plan.sweepPreviews, {});
crons.interval("sweep old place searches", { hours: 24 }, internal.places.sweepSearches, {});
crons.interval("remind people a decision is due", { hours: 1 }, internal.plan.nudge, {});

export default crons;
