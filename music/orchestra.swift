// Plays a list of MIDI events with a SoundFont, faster than real time, inside a concert hall.
// Usage: orchestra <soundfont.sf2> <song.json> <out.f32>   (stereo, 44.1 kHz, 32-bit floats)
import AVFoundation

struct Song: Decodable {
  let seconds: Double
  let hall: Float
  /// Channel, bank and program of each instrument.
  let instruments: [[UInt32]]
  /// Seconds, status, data 1, data 2.
  let events: [[Double]]
}

func check(_ status: OSStatus, _ what: String) {
  guard status != noErr else { return }
  FileHandle.standardError.write("\(what) failed: \(status)\n".data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
let song = try JSONDecoder().decode(Song.self, from: Data(contentsOf: URL(fileURLWithPath: args[2])))
let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
let blockSize: AVAudioFrameCount = 64

let engine = AVAudioEngine()
let synth = AVAudioUnitMIDIInstrument(audioComponentDescription: AudioComponentDescription(
  componentType: kAudioUnitType_MusicDevice, componentSubType: kAudioUnitSubType_MIDISynth,
  componentManufacturer: kAudioUnitManufacturer_Apple, componentFlags: 0, componentFlagsMask: 0))
let hall = AVAudioUnitReverb()
hall.loadFactoryPreset(.largeHall)
hall.wetDryMix = song.hall
engine.attach(synth)
engine.attach(hall)

var bank = URL(fileURLWithPath: args[1]) as CFURL
check(AudioUnitSetProperty(synth.audioUnit, kMusicDeviceProperty_SoundBankURL, kAudioUnitScope_Global, 0, &bank,
  UInt32(MemoryLayout<CFURL>.size)), "Loading the SoundFont")

engine.connect(synth, to: hall, format: format)
engine.connect(hall, to: engine.mainMixerNode, format: format)
try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: blockSize)
try engine.start()

/// Instruments are loaded before the first note, otherwise it would be silent.
func choosePrograms() {
  for part in song.instruments {
    check(MusicDeviceMIDIEvent(synth.audioUnit, 0xB0 | part[0], 0, part[1], 0), "Bank")
    check(MusicDeviceMIDIEvent(synth.audioUnit, 0xC0 | part[0], part[2], 0, 0), "Program")
  }
}
var preload: UInt32 = 1
check(AudioUnitSetProperty(synth.audioUnit, kAUMIDISynthProperty_EnablePreload, kAudioUnitScope_Global, 0, &preload, 4), "Preload on")
choosePrograms()
preload = 0
check(AudioUnitSetProperty(synth.audioUnit, kAUMIDISynthProperty_EnablePreload, kAudioUnitScope_Global, 0, &preload, 4), "Preload off")
choosePrograms()

let block = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: blockSize)!
let total = Int(song.seconds * 44100)
var output = Data(capacity: total * 8)
var interleaved = [Float](repeating: 0, count: Int(blockSize) * 2)
var next = 0
var frame = 0
while frame < total {
  while next < song.events.count, Int(song.events[next][0] * 44100) < frame + Int(blockSize) {
    let event = song.events[next]
    let offset = UInt32(max(0, Int(event[0] * 44100) - frame))
    check(MusicDeviceMIDIEvent(synth.audioUnit, UInt32(event[1]), UInt32(event[2]), UInt32(event[3]), offset), "Note")
    next += 1
  }
  guard try engine.renderOffline(blockSize, to: block) == .success else { fatalError("Rendering stopped") }
  let channels = block.floatChannelData!
  for i in 0..<Int(block.frameLength) {
    interleaved[i * 2] = channels[0][i]
    interleaved[i * 2 + 1] = channels[1][i]
  }
  interleaved.withUnsafeBytes { output.append(contentsOf: $0.prefix(Int(block.frameLength) * 8)) }
  frame += Int(block.frameLength)
}
try output.write(to: URL(fileURLWithPath: args[3]))
