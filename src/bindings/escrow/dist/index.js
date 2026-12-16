import { Buffer } from "buffer";
import { Client as ContractClient, Spec as ContractSpec, } from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";
if (typeof window !== "undefined") {
    //@ts-ignore Buffer exists
    window.Buffer = window.Buffer || Buffer;
}
export const Errors = {
    1: { message: "NotFound" },
    2: { message: "InvalidAmount" },
    3: { message: "InvalidDeadline" },
    4: { message: "InvalidStatus" },
    5: { message: "NotAuthorized" },
    6: { message: "DeadlineNotReached" },
    7: { message: "SameParty" }
};
export class Client extends ContractClient {
    options;
    static async deploy(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options) {
        return ContractClient.deploy(null, options);
    }
    constructor(options) {
        super(new ContractSpec(["AAAAAAAAAAAAAAAGY3JlYXRlAAAAAAAFAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAABnNlbGxlcgAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAACGRlYWRsaW5lAAAABgAAAAEAAAPpAAAABgAAB9AAAAAFRXJyb3IAAAA=",
            "AAAAAAAAAAAAAAAHcmVsZWFzZQAAAAABAAAAAAAAAAJpZAAAAAAABgAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
            "AAAAAAAAAAAAAAAKZ2V0X2VzY3JvdwAAAAAAAQAAAAAAAAACaWQAAAAAAAYAAAABAAAD6QAAB9AAAAAGRXNjcm93AAAAAAfQAAAABUVycm9yAAAA",
            "AAAAAAAAAAAAAAAPcmVmdW5kX2J5X2J1eWVyAAAAAAEAAAAAAAAAAmlkAAAAAAAGAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
            "AAAAAAAAAAAAAAAQcmVmdW5kX2J5X3NlbGxlcgAAAAEAAAAAAAAAAmlkAAAAAAAGAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
            "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAABwAAAAAAAAAITm90Rm91bmQAAAABAAAAAAAAAA1JbnZhbGlkQW1vdW50AAAAAAAAAgAAAAAAAAAPSW52YWxpZERlYWRsaW5lAAAAAAMAAAAAAAAADUludmFsaWRTdGF0dXMAAAAAAAAEAAAAAAAAAA1Ob3RBdXRob3JpemVkAAAAAAAABQAAAAAAAAASRGVhZGxpbmVOb3RSZWFjaGVkAAAAAAAGAAAAAAAAAAlTYW1lUGFydHkAAAAAAAAH",
            "AAAAAQAAAAAAAAAAAAAABkVzY3JvdwAAAAAABgAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAACGRlYWRsaW5lAAAABgAAAAAAAAAGc2VsbGVyAAAAAAATAAAAAAAAAAZzdGF0dXMAAAAAB9AAAAAGU3RhdHVzAAAAAAAAAAAABXRva2VuAAAAAAAAEw==",
            "AAAAAgAAAAAAAAAAAAAABlN0YXR1cwAAAAAAAwAAAAAAAAAAAAAABkZ1bmRlZAAAAAAAAAAAAAAAAAAIUmVsZWFzZWQAAAAAAAAAAAAAAAhSZWZ1bmRlZA==",
            "AAAABQAAAAAAAAAAAAAAB0NyZWF0ZWQAAAAAAQAAAAdjcmVhdGVkAAAAAAQAAAAAAAAAAmlkAAAAAAAGAAAAAQAAAAAAAAAFYnV5ZXIAAAAAAAATAAAAAAAAAAAAAAAGc2VsbGVyAAAAAAATAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=",
            "AAAABQAAAAAAAAAAAAAACFJlZnVuZGVkAAAAAQAAAAhyZWZ1bmRlZAAAAAEAAAAAAAAAAmlkAAAAAAAGAAAAAQAAAAI=",
            "AAAABQAAAAAAAAAAAAAACFJlbGVhc2VkAAAAAQAAAAhyZWxlYXNlZAAAAAEAAAAAAAAAAmlkAAAAAAAGAAAAAQAAAAI="]), options);
        this.options = options;
    }
    fromJSON = {
        create: (this.txFromJSON),
        release: (this.txFromJSON),
        get_escrow: (this.txFromJSON),
        refund_by_buyer: (this.txFromJSON),
        refund_by_seller: (this.txFromJSON)
    };
}
