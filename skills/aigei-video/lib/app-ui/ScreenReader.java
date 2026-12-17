package aigei;

import com.android.uiautomator.testrunner.UiAutomatorTestCase;
import com.android.uiautomator.core.UiDevice;
import com.android.uiautomator.core.Configurator;
import java.io.File;

// 仅在本轮录屏期间复用系统 UIAutomator。命令只能读取当前爱给页面或退出。
public class ScreenReader extends UiAutomatorTestCase {
    public void testRead() throws Exception {
        UiDevice device = getUiDevice();
        Configurator.getInstance().setWaitForIdleTimeout(0);
        String name = getClass().getName().substring(0, getClass().getName().indexOf('.'));
        File dir = new File("/data/local/tmp/" + name);
        File request = new File(dir, "read");
        File result = new File(dir, "page");
        File scratch = new File(System.getenv("ANDROID_DATA"), "local/tmp/" + name);
        scratch.mkdirs();
        File xml = new File(scratch, "view.xml");
        File stop = new File(dir, "stop");
        new File(dir, "ready").createNewFile();
        long last = System.nanoTime();
        while (!stop.exists() && System.nanoTime() - last < 180000000000L) {
            if (!request.delete()) {
                Thread.sleep(70);
                continue;
            }
            if ("com.gei.app".equals(device.getCurrentPackageName())) {
                device.dumpWindowHierarchy(name + "/view.xml");
            }
            if (!xml.renameTo(result) && !new File(dir, "view.xml").renameTo(result)) result.createNewFile();
            last = System.nanoTime();
        }
        new File(dir, "done").createNewFile();
    }
}
