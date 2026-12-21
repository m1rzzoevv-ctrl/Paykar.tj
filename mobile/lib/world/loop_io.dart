// On Android and iOS the store is a Flutter texture: the engine's own ticker drives it.
void Function()? startLoop(void Function() frame) => null;
