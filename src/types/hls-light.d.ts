/**
 * `hls.js/light` — subtitr va alohida ovozsiz yengil yig'ma (Qo'llanma
 * pleyeri, 184 §4). Paket bu yo'lga alohida tip bermaydi — API to'liq
 * yig'ma bilan bir xil.
 */
declare module "hls.js/light" {
  import Hls from "hls.js";

  export * from "hls.js";
  export default Hls;
}
