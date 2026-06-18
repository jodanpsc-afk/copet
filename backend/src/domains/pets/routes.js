const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/pets', (ctx) => ok(ctx.res, service.listPets(ctx.user.id)));
  router.get('/api/pets/default', (ctx) => ok(ctx.res, service.getDefaultPet(ctx.user.id)));
  router.post('/api/pets', (ctx) => created(ctx.res, service.createPet(ctx.user.id, ctx.body)));
  router.get('/api/pets/:petId', (ctx) => ok(ctx.res, service.petSummary(ctx.user.id, ctx.params.petId)));
  router.put('/api/pets/:petId', (ctx) => ok(ctx.res, service.updatePet(ctx.user.id, ctx.params.petId, ctx.body)));
  router.post('/api/pets/:petId/archive', (ctx) => ok(ctx.res, service.archivePet(ctx.user.id, ctx.params.petId)));
  router.delete('/api/pets/:petId', (ctx) => ok(ctx.res, service.deletePet(ctx.user.id, ctx.params.petId)));
  router.post('/api/pets/:petId/default', (ctx) => ok(ctx.res, service.setDefaultPet(ctx.user.id, ctx.params.petId)));
}

module.exports = { register };
