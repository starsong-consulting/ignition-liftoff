import { execFileSync } from 'child_process';
import { join } from 'path';
import { createInterface } from 'readline/promises';
import { parse } from 'semver';

import {
  checkI18nCoverage,
  formatCoverageReport,
  hasCoverageGaps,
} from './i18nCoverage.lib';
import { evaluateTag, normalizeTag } from './releaseTag.lib';

const repo = 'starsong-consulting/ignition-liftoff';
const remote = `git@github.com:${repo}.git`;
const branch = 'ignition-liftoff';
const root = join(__dirname, '..');

const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: yarn release:tag [--yes]');
    return;
  }

  const { version: raw } = JSON.parse(git('show', 'HEAD:package.json'));
  const version = parse(raw);
  if (!version || version.version !== raw) {
    throw new Error(`Invalid package version: ${raw}`);
  }
  const tag = `v${version.version}`;
  const notes = `docs/releases/${tag}.md`;
  if (!git('show', `HEAD:${notes}`)) {
    throw new Error(`Missing release notes: ${notes}`);
  }

  git(
    'fetch',
    '--no-tags',
    remote,
    `refs/heads/${branch}`,
    'refs/tags/v*:refs/tags/v*'
  );
  const head = git('rev-parse', 'HEAD');
  if (head !== git('rev-parse', 'FETCH_HEAD')) {
    throw new Error(`HEAD must match the published ${repo} ${branch} tip`);
  }

  // This checkout also carries upstream Rocket.Chat tags on a separate version line.
  const existingTags = git('ls-remote', '--tags', '--refs', remote, 'v*')
    .split('\n')
    .filter(Boolean)
    .map((line) => normalizeTag(line.split('refs/tags/')[1]));
  const result = evaluateTag({ version, existingTags, force: false });
  if (!result.ok) {
    throw new Error(result.error);
  }
  const baseRef = git(
    'describe',
    '--tags',
    '--abbrev=0',
    ...existingTags.map((name) => `--match=v${name}`),
    `${head}^`
  );
  const report = checkI18nCoverage({ baseRef, headRef: head });
  if (hasCoverageGaps(report)) {
    throw new Error(formatCoverageReport(report));
  }
  console.log(formatCoverageReport(report));
  console.log(`Publish ${repo} ${tag} at ${head}`);
  if (
    !args.includes('--yes') &&
    !args.includes('-y') &&
    process.env.CI !== 'true'
  ) {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      const answer = await rl.question('Proceed? (y/N): ');
      if (!['y', 'yes'].includes(answer.trim().toLowerCase())) {
        return;
      }
    } finally {
      rl.close();
    }
  }

  git('tag', '-a', tag, '-m', `Ignition Liftoff ${raw}`, head);
  git('push', remote, `refs/tags/${tag}`);
  console.log(`https://github.com/${repo}/actions`);
};

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
