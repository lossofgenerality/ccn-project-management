// CCN Project Management · every operation is specified, documented, offered by the kernel and by the stand-in.
// © Computational Classnotes · CC BY-NC-SA 4.0
// tests/kernel-ops.txt is the answer of the real kernel's system.ops, recorded by tests/CCNPMKernelTests.nb
// (Keys[pmOps]); it is checked here against the kernel notebook itself as well.
import fs from 'node:fs';
import { OPS } from '../js/api-spec.js';
import { createMockKernel } from './mock-kernel.mjs';

const spec = OPS.map((o) => o.op).sort();
const kernelOps = fs.readFileSync(new URL('./kernel-ops.txt', import.meta.url), 'utf8').trim().split('\n').sort();
const mock = Object.keys(createMockKernel().ops).sort();
const nb = fs.readFileSync(new URL('../kernel/ff_ccnpmkernel.nb', import.meta.url), 'utf8');
const docs = fs.readFileSync(new URL('../docs/API.md', import.meta.url), 'utf8');
let bad = 0;
const diff = (a, b) => a.filter((x) => !b.includes(x));
const report = (name, missing) => { if (missing.length) { bad++; console.log(`FAIL ${name}: ${missing.join(', ')}`); } else console.log(`ok   ${name}`); };
report('kernel offers every specified operation', diff(spec, kernelOps));
report('every kernel operation is specified', diff(kernelOps, spec));
report('the stand-in offers every specified operation', diff(spec, mock));
report('the stand-in offers nothing unspecified', diff(mock, spec));
const entityOps = /^(project|task|label|calendar|event)\.(create|update|delete)$/;
report('the kernel notebook names every operation', spec.filter((op) => !entityOps.test(op) && !nb.includes(`\\"${op}\\"`)));
report('docs/API.md documents every operation', spec.filter((op) => !docs.includes(`\`${op}\``)));
const authOk = OPS.every((o) => ['none', 'user', 'admin'].includes(o.auth));
report('every operation states its authentication', authOk ? [] : ['auth']);
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
