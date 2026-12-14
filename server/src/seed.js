import Track from './models/Track.js';

export async function seedDatabase() {
  // Remove any previously seeded non-user placeholder tracks
  await Track.deleteMany({ isLocalUpload: false });
}
