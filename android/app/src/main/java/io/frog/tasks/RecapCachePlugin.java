package io.frog.tasks;

import android.net.Uri;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

@CapacitorPlugin(name = "RecapCache")
public class RecapCachePlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String png = call.getString("png");
        if (png == null || png.length() > 12000000 || !png.startsWith("iVBORw0KGgo")) {
            call.reject("Invalid recap");
            return;
        }
        File image = new File(getContext().getCacheDir(), "Frogress-week.png");
        try (FileOutputStream output = new FileOutputStream(image)) {
            output.write(Base64.decode(png, Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException error) {
            call.reject("Could not save recap", error);
            return;
        }
        JSObject result = new JSObject();
        result.put("uri", Uri.fromFile(image).toString());
        call.resolve(result);
    }
}
