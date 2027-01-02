// Checks that this run calls a reusable workflow from the expected commit.
// A workflow referenced by tag runs whatever commit the tag names when the
// run attempt starts; GitHub records that commit on the attempt.
// Fails if the attempt references any other reusable workflow or commit.
//
// Env:
//   GH_TOKEN            Token that can read this repository's workflow runs.
//   WORKFLOW            The reference the caller uses, as
//                       <owner>/<repo>/<path>@<ref>.
//   EXPECTED_SHA        The full commit SHA the reference must resolve to.
//   GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT
//                       The run attempt to check. Actions sets these.

import { api, env, run } from './lib/actions.mjs';

const FULL_SHA = /^[0-9a-f]{40}$/;

async function main() {
  const workflow = env('WORKFLOW');
  const expectedSha = env('EXPECTED_SHA');
  if (!FULL_SHA.test(expectedSha)) {
    throw new Error(`EXPECTED_SHA is not a full commit SHA: ${expectedSha}`);
  }

  // Each attempt resolves the reference again when every job is re-run.
  const attempt = await api(
    `/repos/${env('GITHUB_REPOSITORY')}/actions/runs/${env('GITHUB_RUN_ID')}` +
      `/attempts/${env('GITHUB_RUN_ATTEMPT')}`,
  );
  const referenced = attempt?.referenced_workflows;
  if (!Array.isArray(referenced) || referenced.length === 0) {
    throw new Error('the run attempt lists no referenced workflows');
  }

  const unexpected = referenced.filter(
    (entry) => entry?.path !== workflow || entry?.sha !== expectedSha,
  );
  if (unexpected.length > 0) {
    const found = unexpected.map((entry) => `${entry?.path} at ${entry?.sha}`).join(', ');
    throw new Error(`expected only ${workflow} at ${expectedSha}, but the run references ${found}`);
  }
  console.log(`${workflow} resolves to ${expectedSha}`);
}

run(main);
