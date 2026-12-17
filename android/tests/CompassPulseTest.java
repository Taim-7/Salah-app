package app.salah.prayer;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;

import org.json.JSONObject;
import org.junit.Before;
import org.junit.After;
import org.robolectric.android.controller.ActivityController;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSensor;
import org.robolectric.shadows.ShadowSensorManager;
import org.robolectric.shadows.ShadowVibrator;

import java.util.ArrayList;
import java.util.List;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {30, 35}, qualifiers = "en-rGB-port-xhdpi")
@SuppressWarnings("deprecation")
public class CompassPulseTest {
    private ActivityController<Activity> controller;
    private Activity activity;
    private View view;
    private ShadowVibrator motor;
    private CompassPulse pulse;

    @Before public void setup() {
        controller = Robolectric.buildActivity(Activity.class).create();
        activity = controller.get();
        view = new View(activity);
        motor = shadowOf(activity.getSystemService(Vibrator.class));
        motor.setHasVibrator(true);
        view.setHapticFeedbackEnabled(true);
        pulse = new CompassPulse();
    }

    @After public void cleanup() {
        pulse.stop();
        controller.destroy();
    }

    @Test public void pairedPulseIsNonRepeatingAndRespectsCooldownAndStop() {
        pulse.play(view);
        assertTrue("active", pulse.playing());
        assertTrue("vibrating", motor.isVibrating());
        assertArrayEquals(new long[] {0, 45, 95, 110}, motor.getPattern());
        assertEquals(-1, motor.getRepeat());
        if (Build.VERSION.SDK_INT >= 33) {
            VibrationAttributes attrs = (VibrationAttributes) motor.getVibrationAttributesFromLastVibration();
            assertEquals(VibrationAttributes.USAGE_TOUCH, attrs.getUsage());
            assertEquals(0, attrs.getFlags());
        } else {
            assertEquals(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION,
                    motor.getAudioAttributesFromLastVibration().getUsage());
        }
        pulse.stop();
        assertTrue(motor.isCancelled());
        assertFalse(pulse.playing());
        SystemClock.sleep(1499);
        pulse.play(view);
        assertFalse(pulse.playing());
        SystemClock.sleep(1);
        pulse.play(view);
        assertTrue(pulse.playing());
        SystemClock.sleep(250);
        assertFalse(pulse.playing());
    }

    @Test public void missingMotorAndOptOutAreSilent() {
        motor.setHasVibrator(false);
        pulse.play(view);
        assertFalse(pulse.playing());
        assertFalse(motor.isVibrating());
        motor.setHasVibrator(true);
        view.setHapticFeedbackEnabled(false);
        pulse.play(view);
        assertFalse(pulse.playing());
        view.setHapticFeedbackEnabled(true);
        if (Build.VERSION.SDK_INT < 33) {
            Settings.System.putInt(activity.getContentResolver(), Settings.System.HAPTIC_FEEDBACK_ENABLED, 0);
            pulse.play(view);
            assertFalse(pulse.playing());
            assertFalse(motor.isVibrating());
        }
        pulse.stop();
    }

    @Test public void unavailableStaleTiltedAndWrongSessionDoNotConfirm() throws Exception {
        List<JSONObject> calls = new ArrayList<>();
        DeviceInputs inputs = new DeviceInputs(activity, calls::add);
        inputs.startCompass(1);
        assertEquals("missing", calls.get(0).getString("status"));
        assertFalse(inputs.canConfirmCompass(1, SystemClock.elapsedRealtime()));
        Sensor s = ShadowSensor.newInstance(Sensor.TYPE_ROTATION_VECTOR);
        shadowOf(activity.getSystemService(SensorManager.class)).addSensor(s);
        inputs.startCompass(2);
        assertFalse(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
        SensorEvent e = ShadowSensorManager.createSensorEvent(5);
        e.sensor = s;
        e.accuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
        e.values[3] = 1;
        e.values[4] = .04f;
        SystemClock.sleep(100);
        e.timestamp = SystemClock.elapsedRealtimeNanos();
        inputs.onSensorChanged(e);
        double time = calls.get(calls.size()-1).getDouble("time");
        assertTrue(inputs.canConfirmCompass(2, time));
        assertFalse(inputs.canConfirmCompass(1, time));
        assertFalse(inputs.canConfirmCompass(2, time + 100));
        assertFalse(inputs.canConfirmCompass(2, time - 800));
        SystemClock.sleep(751);
        assertFalse(inputs.canConfirmCompass(2, time));
        assertFalse(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
        e.timestamp = SystemClock.elapsedRealtimeNanos();
        e.accuracy = SensorManager.SENSOR_STATUS_UNRELIABLE;
        inputs.onSensorChanged(e);
        assertFalse(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
        e.accuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
        e.values[0] = .7071068f;
        e.values[3] = .7071068f;
        SystemClock.sleep(100);
        e.timestamp = SystemClock.elapsedRealtimeNanos();
        inputs.onSensorChanged(e);
        assertFalse(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
        e.values[0] = 0;
        e.values[3] = 1;
        SystemClock.sleep(100);
        e.timestamp = SystemClock.elapsedRealtimeNanos();
        inputs.onSensorChanged(e);
        assertTrue(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
        inputs.stopCompass();
        assertFalse(inputs.canConfirmCompass(2, SystemClock.elapsedRealtime()));
    }
}
