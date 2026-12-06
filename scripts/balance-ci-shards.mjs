import { readFileSync } from "node:fs";

const history = JSON.parse(
  readFileSync(new URL("./ci-test-durations.json", import.meta.url), "utf8"),
).seconds;

function independent(suite) {
  // Playwright does not expose describe mode or hooks on the public reporter
  // Suite yet. Unknown metadata keeps the whole file together after upgrades.
  return (
    ["none", "parallel"].includes(suite._parallelMode) &&
    Array.isArray(suite._hooks) &&
    !suite._hooks.some(
      ({ type }) => type === "beforeAll" || type === "afterAll",
    ) &&
    suite.suites.every(independent)
  );
}

function weight(tests) {
  return tests.reduce(
    (seconds, test) =>
      seconds +
      (history[test.id] ?? (test.expectedStatus === "skipped" ? 0 : 7)),
    0,
  );
}

export default class BalanceCiShards {
  async preprocess({ config, suite, testRun }) {
    const { current, total } = config.shard;
    const groups = suite.suites.flatMap((project) =>
      project.suites.flatMap((file) => {
        const tests = file.allTests();
        return file._parallelMode === "parallel" && independent(file)
          ? tests.map((test) => [test])
          : [tests];
      }),
    );
    const jobs = [];
    const remaining = [];
    for (const group of groups) {
      if (group.some((test) => test.tags.includes("@ci-dedicated"))) {
        if (group.length !== 1) {
          throw new Error(
            "A dedicated CI test must be independently parallel.",
          );
        }
        jobs.push({ tests: group, seconds: weight(group) });
      } else remaining.push({ tests: group, seconds: weight(group) });
    }
    const shared = Array.from({ length: total - jobs.length }, () => ({
      tests: [],
      seconds: 0,
      byProject: new Map(),
    }));
    if (!shared.length) throw new Error("No shards remain for shared tests.");
    for (const group of remaining.sort((a, b) => b.seconds - a.seconds)) {
      const project = group.tests[0].parent.project().name;
      // Each Playwright project can occupy one worker. A job's minimum runtime
      // is its longest project workload or total work divided by available workers.
      const score = (job) =>
        Math.max(
          (job.seconds + group.seconds) / config.workers,
          (job.byProject.get(project) ?? 0) + group.seconds,
          ...job.byProject.values(),
        );
      const next = shared.reduce((a, b) =>
        (score(a) - score(b) || a.seconds - b.seconds) <= 0 ? a : b,
      );
      next.tests.push(...group.tests);
      next.seconds += group.seconds;
      next.byProject.set(
        project,
        (next.byProject.get(project) ?? 0) + group.seconds,
      );
    }
    const plan = [...jobs, ...shared];
    const tests = suite.allTests();
    const assigned = plan.flatMap((job) => job.tests.map((test) => test.id));
    const ids = new Set(assigned);
    if (
      plan.some((job) => !job.tests.length) ||
      assigned.length !== tests.length ||
      ids.size !== tests.length ||
      !tests.every((test) => ids.has(test.id))
    ) {
      throw new Error("CI assignment did not cover the full test suite.");
    }
    const selected = new Set(plan[current - 1].tests);
    testRun.skipSharding();
    for (const test of tests) if (!selected.has(test)) testRun.exclude(test);
    console.log(
      `Shard ${current}/${total}: ${selected.size} of ${ids.size} test IDs`,
    );
  }
}
