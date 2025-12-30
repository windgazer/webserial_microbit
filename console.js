(async () => {
    let SIGHUP = false;

    if (window.microbitSIGHUP) {
        window.window.microbitSIGHUP();
        console.warn('Previous SIGHUP handler detected, resetting...');
        await new Promise((resolve) => setTimeout(resolve, 500));
    }

    window.microbitSIGHUP = () => {
        SIGHUP = true;
        console.warn('SIGHUP received, closing port...');
    }

    /**
     * @param reader ReadableStreamDefaultReader<string>
     * @param out string[]
     * @param loopProtection number
     * @returns string[]
     */
    async function readLog(reader, out=[], loopProtection = 0) {
        /** @type {{value: string, done: boolean}} */
        const { value, done } = await reader.read();
        if (done) { // No more values
            return out;
        }
        if (loopProtection > 1000 || SIGHUP) { //value should remain...
            console.log('Loop protection triggered');
            return out.concat(value);
        }
        if (value.indexOf('\n') >= 0) {
            console.log(`Read ${loopProtection} lines...`);
            console.log(out.join(''));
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
            await reader.cancel();
            await reader.releaseLock();
            console.log('Read complete:');
        }

    }

    // - Request a port and open a connection.
    const port = await navigator.serial.requestPort();
    if (!port.opened) {
        // - Wait for the port to open.
        await port.open({ baudRate: 115200 });
        console.log('Port opened:', port);
    }
    window.microbit = port;

    await Promise.all([
        dumpLogs(port),
    ])

    await new Promise((resolve) => setTimeout(resolve, 500));
    await port.close();
    console.log('Port closed:', port);
    delete window.microbitSIGHUP;
})()
