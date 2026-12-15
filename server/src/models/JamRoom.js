import mongoose from 'mongoose';

const jamRoomSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    hostId: {
      type: String,
      required: true,
    },
    hostName: {
      type: String,
      required: true,
    },
    participantIds: {
      type: [String],
      default: [],
    },
    currentTrack: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    isPlaying: {
      type: Boolean,
      default: false,
    },
    position: {
      type: Number,
      default: 0,
    },
    playbackUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    queue: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    messages: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('JamRoom', jamRoomSchema);

