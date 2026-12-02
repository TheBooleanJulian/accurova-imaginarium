// Sample campaigns for the browser-only demo, so a first visit shows a worked example instead of an empty page.
// Everything goes through the normal Repository API and the mock AI, so the data always matches the current schema.
// All clients, products and images are fictional and labelled as samples.
import type { Repository } from './repository';
import type { GraphNode, NodeType } from '@/core/types';
import type { Brief } from '@/core/schemas';

const SEEDED_KEY = 'imaginarium.demo.seeded';

export function demoSeeded(): boolean {
  try {
    return localStorage.getItem(SEEDED_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeeded(): void {
  try {
    localStorage.setItem(SEEDED_KEY, '1');
  } catch {
    /* storage blocked: the demo may re-seed on the next visit, which is harmless */
  }
}

// ------------------------------------------------------------ placeholder images

const token = (name: string, fallback: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** A clearly labelled placeholder picture, drawn with the current theme tokens (never mistaken for a real photo). */
async function placeholder(label: string, caption: string, shape: 'bag' | 'bottle' | 'scene', hue: number): Promise<Blob> {
  const w = 1200;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, token('--surface', 'black'));
  bg.addColorStop(1, token('--surface-overlay', 'gray'));
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // soft light pool, rotated per image so the three placeholders don't look identical
  const light = g.createRadialGradient(w * (0.3 + hue * 0.1), h * 0.3, 10, w * 0.5, h * 0.5, w * 0.7);
  light.addColorStop(0, token('--cyan-tint', 'transparent'));
  light.addColorStop(1, 'transparent');
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);

  g.fillStyle = token('--surface-raised', 'gray');
  g.strokeStyle = token('--line-strong', 'white');
  g.lineWidth = 3;
  g.beginPath();
  if (shape === 'bag') {
    g.roundRect(w * 0.38, h * 0.18, w * 0.24, h * 0.58, 18);
  } else if (shape === 'bottle') {
    g.roundRect(w * 0.45, h * 0.14, w * 0.1, h * 0.62, 30);
  } else {
    g.roundRect(w * 0.12, h * 0.52, w * 0.76, h * 0.2, 12);
    g.moveTo(w * 0.5 + 70, h * 0.3);
    g.arc(w * 0.5, h * 0.3, 70, 0, Math.PI * 2);
  }
  g.fill();
  g.stroke();

  g.fillStyle = token('--ink', 'white');
  g.font = '600 44px "Chakra Petch", system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(label, w / 2, h * 0.88);
  g.fillStyle = token('--ink-muted', 'gray');
  g.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
  g.fillText(caption, w / 2, h * 0.94);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw sample image'))), 'image/jpeg', 0.85));
}

// ------------------------------------------------------------ helpers

function nodeOf(nodes: GraphNode[], type: NodeType, match?: (n: GraphNode) => boolean): GraphNode {
  const n = nodes.find((x) => x.type === type && (!match || match(x)));
  if (!n) throw new Error(`Sample setup: no ${type} node`);
  return n;
}

async function runAndWait(repo: Repository, projectId: string, nodeId: string, operation: string): Promise<void> {
  const r = await repo.runNode(projectId, nodeId, operation, { idempotencyKey: crypto.randomUUID() });
  for (let i = 0; i < 400; i++) {
    const job = (await repo.loadProject(projectId)).jobs.find((j) => j.id === r.job.id);
    if (job?.status === 'succeeded') return;
    if (job && (job.status === 'failed' || job.status === 'cancelled')) throw new Error(`Sample setup: ${operation} ${job.status}`);
    await new Promise((res) => setTimeout(res, 50));
  }
  throw new Error(`Sample setup: ${operation} timed out`);
}

/** Merge data into nodes and save the graph (what the editor does after an upload or a choice). */
async function patchNodes(repo: Repository, projectId: string, patches: Record<string, Record<string, unknown>>): Promise<void> {
  const b = await repo.loadProject(projectId);
  const nodes = b.nodes.map((n) => (patches[n.id] ? { ...n, data: { ...n.data, ...patches[n.id] } } : n));
  await repo.saveGraph(projectId, { nodes, edges: b.edges }, b.project.graphRevision);
}

async function createCampaign(repo: Repository, name: string, client: string, brief: Partial<Brief>) {
  const project = await repo.createProject({ name, client, template: 'campaign', brief });
  return project;
}

// ------------------------------------------------------------ the two sample campaigns

/** Fully worked: references, directions, concepts, poses, shot plan, and a half-finished client review. */
async function seedCoffee(repo: Repository): Promise<void> {
  const project = await createCampaign(repo, 'Spring Roast launch', 'Northline Roasters (sample client)', {
    product: 'Single-origin coffee, 250 g matte kraft bag',
    audience: 'Urban professionals, 25–40, who buy specialty coffee online',
    objective: 'Launch the spring single-origin with a premium, warm look for the web shop and Instagram',
    visualStyle: 'Warm, natural light, tactile textures, a little steam, earthy palette',
    deliverables: '6 hero stills, 4 lifestyle shots, 1 flat lay. Web and Instagram crops.',
    constraints: 'Bag label must stay readable and unaltered. No competitor logos. Matte surfaces only.',
  });
  let b = await repo.loadProject(project.id);
  const productNode = nodeOf(b.nodes, 'image_asset', (n) => n.data.role === 'product');
  const refNode = nodeOf(b.nodes, 'image_asset', (n) => n.data.role === 'reference');
  const product = await repo.uploadAsset(project.id, await placeholder('SAMPLE PRODUCT PHOTO', 'Northline 250 g bag · fictional', 'bag', 0), { role: 'product', filename: 'sample-product-bag.jpg', nodeId: productNode.id });
  const ref1 = await repo.uploadAsset(project.id, await placeholder('SAMPLE REFERENCE 1', 'warm window light · fictional', 'scene', 1), { role: 'reference', filename: 'sample-reference-window-light.jpg', nodeId: refNode.id });
  const ref2 = await repo.uploadAsset(project.id, await placeholder('SAMPLE REFERENCE 2', 'ceramic + steam · fictional', 'bottle', 2), { role: 'reference', filename: 'sample-reference-ceramic.jpg', nodeId: refNode.id });
  await patchNodes(repo, project.id, { [productNode.id]: { assetIds: [product.id] }, [refNode.id]: { assetIds: [ref1.id, ref2.id] } });

  await runAndWait(repo, project.id, nodeOf(b.nodes, 'reference_analysis').id, 'analyze');
  const concept = nodeOf(b.nodes, 'concept_generator');
  await runAndWait(repo, project.id, concept.id, 'directions');

  await patchNodes(repo, project.id, { [concept.id]: { selectedDirection: 0 } });
  await runAndWait(repo, project.id, concept.id, 'render');
  await runAndWait(repo, project.id, nodeOf(b.nodes, 'pose_generator').id, 'poses');
  await runAndWait(repo, project.id, nodeOf(b.nodes, 'shot_planner').id, 'plan');

  // A client review in progress: two approved, one change request, one note.
  b = await repo.loadProject(project.id);
  const images = b.assets.filter((a) => a.role === 'concept' || a.role === 'pose');
  if (images[0]) await repo.recordApproval(project.id, images[0].id, 'approved');
  if (images[1]) await repo.recordApproval(project.id, images[1].id, 'approved');
  if (images[2]) await repo.recordApproval(project.id, images[2].id, 'changes_requested', 'Sample feedback: can the steam be softer and the bag label a touch larger?');
  if (images[0]) await repo.addComment(project.id, { assetId: images[0].id, body: 'Sample comment: love the warm tone on this one.' });
  await repo.updateProject(project.id, { status: 'in_review' });
}

/** Partly done: brief, uploads and three directions, ready for you to pick one and carry on. */
async function seedLinen(repo: Repository): Promise<void> {
  const project = await createCampaign(repo, 'Resort linen capsule', 'Linen & Harbour (sample client)', {
    product: 'Five-piece linen resort capsule in sand, sage and white',
    audience: 'Women 28–45 planning holiday wardrobes',
    objective: 'Showcase easy, breathable pieces for the summer catalogue',
    visualStyle: 'Bright, airy, coastal; natural movement; minimal props',
    deliverables: '8 on-model stills, 2 detail close-ups',
    constraints: 'Colours must stay true to the fabric. Model release required for every frame.',
  });
  const b = await repo.loadProject(project.id);
  const productNode = nodeOf(b.nodes, 'image_asset', (n) => n.data.role === 'product');
  const refNode = nodeOf(b.nodes, 'image_asset', (n) => n.data.role === 'reference');
  const product = await repo.uploadAsset(project.id, await placeholder('SAMPLE PRODUCT PHOTO', 'linen shirt · fictional', 'scene', 1), { role: 'product', filename: 'sample-linen-shirt.jpg', nodeId: productNode.id });
  const ref = await repo.uploadAsset(project.id, await placeholder('SAMPLE REFERENCE', 'coastal light · fictional', 'scene', 2), { role: 'reference', filename: 'sample-reference-coastal.jpg', nodeId: refNode.id });
  await patchNodes(repo, project.id, { [productNode.id]: { assetIds: [product.id] }, [refNode.id]: { assetIds: [ref.id] } });
  await runAndWait(repo, project.id, nodeOf(b.nodes, 'reference_analysis').id, 'analyze');
  await runAndWait(repo, project.id, nodeOf(b.nodes, 'concept_generator').id, 'directions');
}

// ------------------------------------------------------------ public API

let inFlight: Promise<void> | null = null;

/** Adds the two sample campaigns to the signed-in account. Safe to call twice at once. */
export function loadSampleCampaigns(repo: Repository): Promise<void> {
  inFlight ??= (async () => {
    try {
      // Newest first in the list, so seed the worked example last.
      await seedLinen(repo);
      await seedCoffee(repo);
      markSeeded();
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** First visit only: fill an empty demo. Returns true if it seeded anything. */
export async function ensureDemoSeeded(repo: Repository): Promise<boolean> {
  if (repo.mode !== 'local' || demoSeeded()) return false;
  if ((await repo.listProjects()).length > 0) {
    markSeeded();
    return false;
  }
  await loadSampleCampaigns(repo);
  return true;
}

/** Delete this account's projects and load the samples again. */
export async function resetDemo(repo: Repository): Promise<void> {
  for (const s of await repo.listProjects()) if (s.myRole === 'owner') await repo.deleteProject(s.project.id);
  await loadSampleCampaigns(repo);
}
