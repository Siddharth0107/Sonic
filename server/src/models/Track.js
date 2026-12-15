import mongoose from 'mongoose';

const trackSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    artist: {
      type: String,
      trim: true,
      default: '',
    },
    album: {
      type: String,
      trim: true,
      default: '',
    },
    genre: {
      type: String,
      trim: true,
      default: 'Pop',
    },
    mediaType: {
      type: String,
      enum: ['audio', 'video'],
      default: 'audio',
    },
    duration: {
      type: Number,
      default: 0,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      default: null,
    },
    originalFileName: {
      type: String,
      default: null,
      index: true,
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    fileHash: {
      type: String,
      default: null,
      index: true,
    },
    mimeType: {
      type: String,
      default: 'audio/mpeg',
    },
    coverUrl: {
      type: String,
      default: '',
    },
    captionUrl: {
      type: String,
      default: '',
    },
    captions: [
      {
        label: { type: String, default: 'Captions' },
        srclang: { type: String, default: 'en' },
        url: { type: String, required: true },
      },
    ],
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isLocalUpload: {
      type: Boolean,
      default: false,
    },
    plays: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

trackSchema.index({ title: 'text', artist: 'text', album: 'text', genre: 'text' });

export default mongoose.model('Track', trackSchema);

