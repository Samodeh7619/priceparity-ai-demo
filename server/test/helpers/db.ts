import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo: MongoMemoryServer;

export async function connectTestDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

export async function clearTestDb() {
  for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({});
}

export async function closeTestDb() {
  await mongoose.disconnect();
  await mongo.stop();
}
