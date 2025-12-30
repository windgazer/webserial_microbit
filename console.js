(async () => {
    if (window.microbit) {
        console.log('Closing existing port:', window.microbit);
        if (window.microbitReader) {
            await window.microbitReader.releaseLock();
        }
        await window.microbit.close();
        delete window.microbitReader;
        delete window.microbit;
    }

    /**
     * @param reader ReadableStreamDefaultReader<string>
     * @param out string[]
     * @param loopProtection number
     * @returns string[]
     */
    async function readLog(reader, out=[], loopProtection = 0) {
        const { value, done } = await reader.read();
        if (loopProtection > 1000) {
            console.log('Loop protection triggered');
            return out.concat(value);
        }
        if (done) {
            return out;
        }
        if (loopProtection % 100 === 0) {
            console.log(`Read ${loopProtection} lines...`);
            console.log(out.join('\n'));
        }
        return readLog(reader, out.concat(value), loopProtection + 1);
    }

    async function dumpLogs(microbitPort) {
        // CODELAB: Add code to read the stream here.
        let decoder = new TextDecoderStream();
        microbitPort.readable.pipeTo(decoder.writable);
        const inputStream = decoder.readable;
        const reader = inputStream.getReader();
        window.microbitReader = reader;
        console.log('Port opened for reading:', microbitPort);

        try {
            const out = await readLog(reader);
            console.log(out.join('\n'));
        } catch (error) {
            console.error('Error while reading logs:', error);
        } finally {
            reader.releaseLock();
            console.log('Read complete:');
        }

    }

    async function resetMicrobit(microbitPort) {
        // Hardware reset using DTR signal (more reliable than Ctrl-C)
        console.log('Performing hardware reset...');
        await microbitPort.setSignals({ dataTerminalReady: false });
        await new Promise(resolve => setTimeout(resolve, 100));
        await microbitPort.setSignals({ dataTerminalReady: true });
        await new Promise(resolve => setTimeout(resolve, 500)); // Wait for micro:bit to restart
        
        // Now send Ctrl-C to get to REPL prompt
        const writer = microbitPort.writable.getWriter();
        const ctrlC = new Uint8Array([0x03]); // Ctrl-C
        const ctrlD = new Uint8Array([0x04]); // Ctrl-D (soft reboot)
        
        await writer.write(ctrlC);
        await new Promise(resolve => setTimeout(resolve, 200));
        await writer.write(ctrlC);
        await new Promise(resolve => setTimeout(resolve, 200));
        await writer.write(ctrlC);
        await new Promise(resolve => setTimeout(resolve, 300));
        
        writer.releaseLock();
        console.log('Hardware reset and Ctrl-C sent to micro:bit');
    }

    // - Request a port and open a connection.
    const port = await navigator.serial.requestPort();
    // - Wait for the port to open.
    await port.open({ baudRate: 115200 });
    window.microbit = port;
    console.log('Port opened:', port);

    await Promise.all([
        dumpLogs(port),
        resetMicrobit(port),
    ])

    if (!reader.closed) {
        await reader.releaseLock();
    }
    delete window.microbitReader;
    await port.close();
    console.log('Port closed:', port);
    delete window.microbit;
})()
