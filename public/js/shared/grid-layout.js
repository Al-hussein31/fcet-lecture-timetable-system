/**
 * grid-layout.js
 *
 * What it does: works out where each session card goes inside ONE day column of the week grid.
 *
 * Why it exists: in a room view or a lecturer view, two sessions at the same time are a clash.
 * The officer must SEE both, so overlapping cards are placed side by side in "lanes" instead of
 * one hiding the other. Non-overlapping cards use the full column width.
 *
 * How it works:
 *   1. Sort the sessions by start time.
 *   2. Group them into "clusters": sessions joined by any chain of overlaps.
 *   3. Inside a cluster, give each session the lowest lane that is free at its start time.
 *   4. Every session in a cluster gets the same lane count, so their widths line up.
 *
 * Used by: week-grid.js (browser). Pure logic with no page code, so it is unit tested.
 * Implements: supports FR-15, FR-16, FR-17 (clashes visible), NFR-01 (usability).
 */

/**
 * Lay out the sessions of a single day.
 * @param {{id:string,start:number,end:number}[]} sessions sessions on the same day
 * @returns {{session:object, lane:number, lanes:number}[]} lane is 0-based; lanes is how many lanes its cluster uses
 */
export function layoutDay(sessions) {
  const sorted = [...sessions].sort((a, b) => a.start - b.start || a.end - b.end);
  const result = [];
  let cluster = [];        // placed items of the cluster being built
  let laneEnds = [];       // for each lane, the time its last session ends
  let clusterEnd = -1;     // latest end time in the current cluster

  /** Close the current cluster: every member learns how many lanes the cluster used. */
  const closeCluster = () => {
    for (const item of cluster) item.lanes = laneEnds.length;
    result.push(...cluster);
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const session of sorted) {
    // A session starting at or after the cluster's end does not overlap it: start a new cluster.
    // (">=" keeps back-to-back lectures, for example 10:00 to 12:00 then 12:00 to 14:00, apart.)
    if (cluster.length && session.start >= clusterEnd) closeCluster();

    // Lowest lane whose previous session has already finished.
    let lane = laneEnds.findIndex((end) => end <= session.start);
    if (lane === -1) { lane = laneEnds.length; laneEnds.push(session.end); } else { laneEnds[lane] = session.end; }

    cluster.push({ session, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, session.end);
  }
  if (cluster.length) closeCluster();
  return result;
}
