// Sample file with Prisma database queries
import { db } from './db';

async function getAnmeldungen(flohmarkt: string) {
  const anmeldungen = await db.anmeldung.findMany({ 
    where: { flohmarkt: params.flohmarkt } 
  });
  return anmeldungen;
}

async function getUser(id: string) {
  const user = await db.user.findUnique({
    where: { id }
  });
  return user;
}

async function createPost(data: any) {
  await db.post.create({
    data
  });
}

async function updateBooking(id: string, data: any) {
  return db.booking.update({
    where: { id },
    data
  });
}

async function deleteFlohmarkt(id: string) {
  await db.flohmarkt.delete({
    where: { id }
  });
}
