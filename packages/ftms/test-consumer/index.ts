import { FTMS_ERROR_CODE, mapState, type MachineStatus, type Trainer } from "@open-trainer/ftms";
import { targetPowerCommand } from "@open-trainer/ftms/raw";
import { createMockTrainer } from "@open-trainer/ftms/testing";
import { createTrainer, type FtmsTransport } from "@open-trainer/ftms/transport";
import { createWebBluetoothTrainer } from "@open-trainer/ftms/web-bluetooth";

const mock: Trainer = createMockTrainer();
const connectionLabel = mapState(mock.connection, (state) => state.toUpperCase());
const encodedPower = targetPowerCommand(200);
function handleStatus(status: MachineStatus): void {
  if (status.kind === "control-permission-lost") {
    console.warn(FTMS_ERROR_CODE.commandDesynchronized);
  }
}
const unsubscribeStatus = mock.machineStatusEvents.subscribe(handleStatus);

declare const customTransport: FtmsTransport;
const custom: Trainer = createTrainer(customTransport);
const browser: Trainer = createWebBluetoothTrainer();

export { connectionLabel, encodedPower, custom, browser };
unsubscribeStatus();
