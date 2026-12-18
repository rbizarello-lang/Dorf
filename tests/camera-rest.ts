import { CameraRig } from '../src/render/cameraRig';

function check(ok: boolean, message: string) {
  if (!ok) throw Error(message);
}
const rig = new CameraRig();
rig.target.y = 0.42;
check(!rig.moving(0.42) && rig.moving(0.41) && rig.moving(), 'Repouso e mudança de cota');
rig.goal.x = 1;
check(rig.moving(0.42), 'O repouso na encosta ocultou a navegação horizontal');
rig.goal.x = 0;
rig.goalDist += 0.1;
check(rig.moving(0.42), 'O repouso na encosta ocultou o zoom');
